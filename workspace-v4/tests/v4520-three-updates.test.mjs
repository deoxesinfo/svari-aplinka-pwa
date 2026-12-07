import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import {preparePerson} from "../server/person-contract.mjs";
import {validateResidence} from "../server/person-residence.mjs";
import {rowOf} from "../server/core-contract.mjs";
import {projectScoped} from "../server/scoped-core-contract.mjs";
import {RELEASE_NOTICE,RELEASE_ORDINAL,releaseOrdinal} from "../src/lib/release-notice.mjs";
import {readNoticeSQL,acknowledgeNoticeSQL,noticeResponse,validAcknowledge} from "../server/release-notice-contract.mjs";
import {onRequest} from "../../functions/api/health.js";
import {emptyBootstrapPredicate,EMPTY_BOOTSTRAP_13} from "../../server/security/empty-bootstrap-schema.mjs";
// Node 22.16 runs workspace tests without TS stripping. Extract the exact production SQL string, not an imitation.
const source=readFileSync(new URL("../../server/sa-v3-current-access.ts",import.meta.url),"utf8");
const match=source.match(/export const CURRENT_ACCESS_SQL=("(?:\\.|[^"\\])*");/);
assert.ok(match,"CURRENT_ACCESS_SQL source string required");
const CURRENT_ACCESS_SQL=JSON.parse(match[1]);
const now="2026-12-05T10:00:00.000Z";
const draft={name:"Synthetic employee",role:"darbuotojas",status:"aktyvus",startedAt:"2026-01-01"};
const res={homeAddress:" Gatvė 10B-24 ",homeCity:"Kaunas"};
test("residence optional, alphanumeric house number, custom settlement, validated and clearable",()=>{
 assert.deepEqual(validateResidence({}),{});
 assert.deepEqual(validateResidence(res),{homeAddress:"Gatvė 10B-24",homeCity:"Kaunas"});
 assert.deepEqual(validateResidence({homeCity:"Kitas",homeCityOther:" Ramučiai "}),{homeCity:"Kitas",homeCityOther:"Ramučiai"});
 for(const v of [{homeCity:"x"},{homeCity:"Kitas"},{homeAddress:"x".repeat(241)},{homeAddress:123},{homeAddress:"bad\nline"}])assert.throws(()=>validateResidence(v),/PERSON_RESIDENCE_INVALID/);
 assert.deepEqual(validateResidence({homeAddress:"",homeCity:"",homeCityOther:""},res),{});
 assert.deepEqual(validateResidence({},res),{homeAddress:"Gatvė 10B-24",homeCity:"Kaunas"});
});
test("person create/update/archive retain residence and staff projection never exposes it",()=>{
 const p=preparePerson({action:"create",data:{...draft,...res}},[],"p1",now);
 assert.equal(p.data.homeAddress,"Gatvė 10B-24");
 const row=rowOf("people",{id:p.id,data_json:JSON.stringify(p.data),status:p.status,updated_at:p.updatedAt});
 assert.equal(row.homeCity,"Kaunas");
 for(const k of ["homeAddress","homeCity","homeCityOther"])assert.ok(!Object.hasOwn(projectScoped("people",row),k));
 const updated=preparePerson({action:"update",id:row.id,expectedUpdatedAt:row.updatedAt,data:{...draft,notes:"changed"}},[row],"unused",now);
 assert.equal(updated.data.homeAddress,row.homeAddress);
 const archive=preparePerson({action:"archive",id:row.id,expectedUpdatedAt:row.updatedAt,endedAt:"2026-12-05"},[row],"unused",now);
 assert.equal(archive.data.homeAddress,row.homeAddress);
});
function fixture(n=13){const db=new DatabaseSync(":memory:");db.exec("PRAGMA foreign_keys=ON");const dir=new URL("../../db/migrations/",import.meta.url);for(const file of readdirSync(dir).filter(x=>x.endsWith(".sql")).sort().slice(0,n))db.exec(readFileSync(new URL(file,dir),"utf8"));return db;}
test("0013 health and empty bootstrap accept reviewed additive schema",async()=>{const db=fixture();try{const binding={prepare:sql=>({first:async()=>db.prepare(sql).get()})};const health=await onRequest({request:new Request("https://example.invalid/api/health"),env:{SA_DB:binding}});assert.equal(health.status,200);const p=await emptyBootstrapPredicate(binding);assert.equal(p,EMPTY_BOOTSTRAP_13);assert.equal(db.prepare("SELECT CASE WHEN "+p+" THEN 1 ELSE 0 END AS allowed").get().allowed,1);db.exec("DROP TABLE sa_release_notice_acknowledgements");assert.equal((await onRequest({request:new Request("https://example.invalid/api/health"),env:{SA_DB:binding}})).status,503);}finally{db.close();}});
test("release acknowledgements isolate active user and org, stale version never lowers cursor",()=>{
 const db=fixture();try{
  for(const [org,user,role] of [["o1","u1","admin"],["o1","u2","worker"],["o2","u3","manager"]]){
   db.prepare("INSERT OR IGNORE INTO sa_organizations(id,name) VALUES(?,?)").run(org,org);
   db.prepare("INSERT INTO sa_users(id,email) VALUES(?,?)").run(user,user+"@example.invalid");
   db.prepare("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,?,1)").run(org,user,role);
   db.prepare("INSERT INTO sa_account_directory(organization_id,user_id,email,activation_required) VALUES(?,?,?,0)").run(org,user,user+"@example.invalid");
   db.prepare("INSERT INTO sa_sessions(id,user_id,session_token_hash,expires_at) VALUES(?,?,?,?)").run("s"+user,user,"h"+user,"2099-01-01T00:00:00.000Z");
  }
  const get=db.prepare(readNoticeSQL(CURRENT_ACCESS_SQL)),ack=db.prepare(acknowledgeNoticeSQL(CURRENT_ACCESS_SQL));
  const principal=(org,user)=>({organization:{id:org},user:{id:user}});
  for(const [o,u] of [["o1","u1"],["o1","u2"],["o2","u3"]])assert.equal(noticeResponse(get.get("h"+u),principal(o,u)).notice.version,RELEASE_NOTICE.version);
  assert.equal(ack.get(RELEASE_ORDINAL,"hu1","o1","u2"),undefined);
  assert.equal(ack.get(RELEASE_ORDINAL,"hu1","o2","u3"),undefined);
  assert.equal(ack.get(RELEASE_ORDINAL,"hu1","o1","u1").last_release,RELEASE_ORDINAL);
  assert.equal(noticeResponse(get.get("hu1"),principal("o1","u1")).notice,null);
  assert.equal(noticeResponse(get.get("hu2"),principal("o1","u2")).notice.version,RELEASE_NOTICE.version);
  assert.equal(noticeResponse(get.get("hu3"),principal("o2","u3")).notice.version,RELEASE_NOTICE.version);
  assert.equal(ack.get(RELEASE_ORDINAL-1,"hu1","o1","u1").last_release,RELEASE_ORDINAL);
  assert.equal(db.prepare("SELECT count(*) AS n FROM sa_release_notice_acknowledgements").get().n,1);
  db.exec("UPDATE sa_sessions SET revoked_at='2026-01-01' WHERE user_id='u2'");
  assert.equal(ack.get(RELEASE_ORDINAL,"hu2","o1","u2"),undefined);
 }finally{db.close();}
});
test("only exact current release acknowledgement request accepted",async()=>{const url="https://example.invalid/api/workspace/release-notice";const req=v=>new Request(url,{method:"POST",headers:{"x-sa-release":v}});assert.equal(await validAcknowledge(req(RELEASE_NOTICE.version)),true);assert.equal(await validAcknowledge(req("V4.5.19")),false);assert.equal(await validAcknowledge(new Request(url+"?userId=other",{method:"POST",headers:{"x-sa-release":RELEASE_NOTICE.version}})),false);const [major,minor,patch]=RELEASE_NOTICE.version.slice(1).split(".").map(Number);const future="V"+major+"."+minor+"."+(patch+1);assert.ok(releaseOrdinal(future)>RELEASE_ORDINAL);assert.equal(await validAcknowledge(req(future)),false);});
test("automatic reload remains guarded and no program update controls are rendered",()=>{const c=readFileSync(new URL("../src/components/app/PwaUpdate.tsx",import.meta.url),"utf8");assert.match(c,/dirty:dirty.current/);assert.match(c,/held:updateHeld\(\)/);assert.match(c,/return null;/);assert.doesNotMatch(c,/<button|<Button|setAvailable/);});
