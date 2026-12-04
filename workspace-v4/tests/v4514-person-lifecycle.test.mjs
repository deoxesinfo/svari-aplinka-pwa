import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import {personLifecycleStatements} from "../server/person-lifecycle-sql.mjs";
function fixture(){
 const db=new DatabaseSync(":memory:");db.exec("PRAGMA foreign_keys=ON");
 const dir=new URL("../../db/migrations/",import.meta.url);for(const f of readdirSync(dir).filter(f=>f.endsWith(".sql")).sort())db.exec(readFileSync(new URL(f,dir),"utf8"));
 db.exec("INSERT INTO sa_organizations(id,name) VALUES('o','Test'),('other','Other'); INSERT INTO sa_users(id,email) VALUES('a','admin@example.com'),('u','worker@example.com'),('v','other@example.com'); INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES('o','a','admin',1),('o','u','worker',1),('other','v','worker',1); INSERT INTO sa_account_directory(organization_id,user_id,email) VALUES('o','a','admin@example.com'),('o','u','worker@example.com'),('other','v','other@example.com'); INSERT INTO sa_people(id,organization_id,data_json,status) VALUES('p','o','{}','nebedirba'),('q','other','{}','aktyvus'); INSERT INTO sa_person_accounts VALUES('o','p','u'),('other','q','v'); INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) VALUES('s','u','h','2099-01-01'); INSERT INTO sa_account_tokens(id,organization_id,user_id,purpose,token_hash,expires_at) VALUES('t','o','u','invite','hash','2099-01-01');");
 return db;
}
const now="2026-12-04T10:00:00.000Z";
function run(db,mode,auditId,withAudit=true){db.exec("BEGIN");try{
 if(withAudit)db.prepare("INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json) VALUES(?,'o','a',?,'person','p','{}')").run(auditId,mode==="purge"?"person.purge":"person.lifecycle.archive");
 for(const {sql,args} of personLifecycleStatements(mode,{org:"o",person:"p",actor:"a",now,auditId}))db.prepare(sql).run(...args);
 db.exec("COMMIT");
 }catch(e){db.exec("ROLLBACK");throw e;}
}
test("archive suspends login; purge releases email and detaches live link while preserving historical identity",()=>{const db=fixture();try{
 run(db,"archive","audit1");assert.equal(db.prepare("SELECT active FROM sa_memberships WHERE user_id='u'").get().active,0);
 assert.equal(db.prepare("SELECT email FROM sa_users WHERE id='u'").get().email,"worker@example.com");
 run(db,"purge","audit2");assert.equal(db.prepare("SELECT active FROM sa_memberships WHERE user_id='u'").get().active,0);assert.ok(db.prepare("SELECT revoked_at FROM sa_sessions WHERE id='s'").get().revoked_at);assert.ok(db.prepare("SELECT used_at FROM sa_account_tokens WHERE id='t'").get().used_at);assert.equal(db.prepare("SELECT email FROM sa_users WHERE id='u'").get().email,"removed-u@sa.invalid");assert.equal(db.prepare("SELECT email FROM sa_account_directory WHERE user_id='u'").get().email,"removed-u@sa.invalid");
 db.exec("INSERT INTO sa_users(id,email) VALUES('new','worker@example.com')");assert.equal(db.prepare("SELECT user_id FROM sa_person_accounts WHERE person_id='p'").get(),undefined);assert.equal(db.prepare("SELECT json_extract(details_json,'$.personId') AS p FROM sa_account_lifecycle_events WHERE id='audit2'").get().p,"p");
 assert.equal(db.prepare("SELECT active FROM sa_memberships WHERE user_id='v'").get().active,1);assert.equal(db.prepare("PRAGMA foreign_key_check").all().length,0);
}finally{db.close()}});
test("no audit means no lifecycle changes",()=>{const db=fixture();try{run(db,"purge","absent",false);assert.equal(db.prepare("SELECT email FROM sa_users WHERE id='u'").get().email,"worker@example.com");assert.equal(db.prepare("SELECT active FROM sa_memberships WHERE user_id='u'").get().active,1);}finally{db.close()}});
