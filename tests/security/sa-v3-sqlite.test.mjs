// Run manually with Node 22+: node --test tests/security/sa-v3-sqlite.test.mjs
// In-memory SQLite only. No Cloudflare, Supabase, GitHub Actions or live network.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const paths=[
  "db/migrations/0001_sa_v3_core.sql",
  "db/migrations/0002_sa_v3_messaging_photos.sql",
  "db/migrations/0003_sa_v3_compatibility.sql"
];
const sql=paths.map(path=>readFileSync(new URL("../../"+path,import.meta.url),"utf8"));
function open(){
  const db=new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON;");
  return db;
}
function objects(db){
  return db.prepare("SELECT type,name,tbl_name AS tblName FROM sqlite_master WHERE type IN ('table','index','trigger') AND name NOT LIKE 'sqlite_%' ORDER BY type,name").all();
}
const tables=db=>objects(db).filter(row=>row.type==="table").map(row=>row.name).filter(name=>name!=="_cf_KV");
test("three migrations create precisely 13, 22 and 25 application tables",()=>{
  const db=open();
  try{
    db.exec(sql[0]);
    assert.equal(tables(db).length,13);
    db.exec(sql[1]);
    assert.equal(tables(db).length,22);
    db.exec(sql[2]);
    assert.equal(tables(db).length,25);
    for(const name of ["sa_recruitment_links","sa_account_directory","sa_staff_message_purge_audit"])
      assert.ok(tables(db).includes(name),name);
    assert.deepEqual(db.prepare("SELECT version FROM sa_schema_versions ORDER BY version").all().map(row=>row.version),["0001","0002","0003"]);
    assert.equal(db.prepare("PRAGMA foreign_keys").get().foreign_keys,1);
  } finally {db.close();}
});
test("empty bootstrap: no users, jobs, addresses, messages or recruitment entries",()=>{
  const db=open();
  try{
    sql.forEach(s=>db.exec(s));
    for(const table of ["sa_users","sa_jobs","sa_addresses","sa_staff_messages","sa_recruitment_links","sa_account_directory"])
      assert.equal(db.prepare("SELECT count(*) AS n FROM "+table).get().n,0,table);
  } finally {db.close();}
});
test("composite organization FKs prevent cross-tenant addresses and invitations",()=>{
  const db=open();
  try{
    sql.forEach(s=>db.exec(s));
    db.prepare("INSERT INTO sa_organizations(id,name) VALUES (?,?)").run("orgA","Švari Aplinka TEST");
    db.prepare("INSERT INTO sa_organizations(id,name) VALUES (?,?)").run("orgB","Other TEST");
    db.prepare("INSERT INTO sa_users(id,email) VALUES (?,?)").run("userA","example@test.invalid");
    db.prepare("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES (?,?,?,?)").run("orgA","userA","admin",1);
    db.prepare("INSERT INTO sa_addresses(id,organization_id,data_json) VALUES (?,?,?)").run("addrA","orgA","{}");
    assert.throws(()=>db.prepare("INSERT INTO sa_jobs(id,organization_id,address_id,data_json) VALUES (?,?,?,?)").run("jobB","orgB","addrA","{}"),/FOREIGN KEY/i);
    assert.throws(()=>db.prepare("INSERT INTO sa_account_directory(organization_id,user_id,email) VALUES (?,?,?)").run("orgB","userA","a@test.invalid"),/FOREIGN KEY/i);
    db.prepare("INSERT INTO sa_account_directory(organization_id,user_id,email) VALUES (?,?,?)").run("orgA","userA","a@test.invalid");
    assert.equal(db.prepare("SELECT count(*) AS n FROM sa_account_directory").get().n,1);
  } finally{db.close();}
});
test("recruitment JSON validation and purge audit survive removed message rows",()=>{
  const db=open();
  try{
    sql.forEach(s=>db.exec(s));
    db.prepare("INSERT INTO sa_organizations(id,name) VALUES (?,?)").run("orgA","TEST");
    assert.throws(()=>db.prepare("INSERT INTO sa_recruitment_links(id,organization_id,data_json) VALUES (?,?,?)").run("rA","orgA","invalid-json"),/CHECK/i);
    db.prepare("INSERT INTO sa_recruitment_links(id,organization_id,data_json) VALUES (?,?,?)").run("rA","orgA",'{"title":"Test"}');
    db.prepare("INSERT INTO sa_staff_message_purge_audit(id,organization_id,message_id,recipient_id) VALUES (?,?,?,?)").run("aA","orgA","purged-message","deleted-recipient");
    assert.equal(db.prepare("SELECT message_id FROM sa_staff_message_purge_audit WHERE id=?").get("aA").message_id,"purged-message");
  } finally{db.close();}
});

test("organization-level suspension and activation strictly gate D1 membership",()=>{
  const db=open();
  try {
    sql.forEach(s=>db.exec(s));
    db.prepare("INSERT INTO sa_organizations(id,name) VALUES (?,?)").run("orgA","Test A");
    db.prepare("INSERT INTO sa_organizations(id,name) VALUES (?,?)").run("orgB","Test B");
    db.prepare("INSERT INTO sa_users(id,email) VALUES (?,?)").run("userA","userA@example.invalid");
    for(const org of ["orgA","orgB"])
      db.prepare("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES (?,?,?,?)")
        .run(org,"userA","worker",1);
    db.prepare("INSERT INTO sa_account_directory(organization_id,user_id,email,activation_required) VALUES (?,?,?,?)")
      .run("orgA","userA","userA@example.invalid",1);
    db.prepare("INSERT INTO sa_account_directory(organization_id,user_id,email,activation_required) VALUES (?,?,?,?)")
      .run("orgB","userA","userA@example.invalid",0);

    const query=db.prepare("SELECT role FROM sa_memberships WHERE organization_id=? AND user_id=? AND active=1 " +
      "AND EXISTS (SELECT 1 FROM sa_account_directory d " +
      "WHERE d.organization_id=sa_memberships.organization_id AND d.user_id=sa_memberships.user_id " +
      "AND d.suspended_at IS NULL AND d.deleted_at IS NULL " +
      "AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL)) LIMIT 1");
    const allowed=(org)=>Boolean(query.get(org,"userA"));
    assert.equal(allowed("orgA"),false,"pending account blocked");
    assert.equal(allowed("orgB"),true,"separate exempt organization allowed");
    db.prepare("UPDATE sa_account_directory SET activation_completed_at=? WHERE organization_id=?")
      .run("2026-11-30T00:00:00Z","orgA");
    assert.equal(allowed("orgA"),true,"activated account allowed");
    db.prepare("UPDATE sa_account_directory SET suspended_at=? WHERE organization_id=?")
      .run("2026-11-30T01:00:00Z","orgA");
    assert.equal(allowed("orgA"),false,"suspended organization blocked");
    assert.equal(allowed("orgB"),true,"other active organization retained");
    db.prepare("UPDATE sa_account_directory SET deleted_at=? WHERE organization_id=?")
      .run("2026-11-30T02:00:00Z","orgB");
    assert.equal(allowed("orgB"),false,"deleted account blocked");
    db.prepare("UPDATE sa_account_directory SET deleted_at=NULL WHERE organization_id=?").run("orgB");
    db.prepare("UPDATE sa_memberships SET active=0 WHERE organization_id=?").run("orgB");
    assert.equal(allowed("orgB"),false,"inactive membership blocked");
  } finally {db.close();}
});
