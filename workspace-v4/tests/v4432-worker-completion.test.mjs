import test from "node:test";import assert from "node:assert/strict";import {completionCommand,completionPlan,completionBatch,confirmCompletion} from "../server/worker-completion.mjs";
const id=n=>"10000000-0000-4000-8000-"+String(n).padStart(12,"0"),rev="2026-12-03T08:00:00.000Z",now="2026-12-03T08:10:00.000Z",s={role:"worker",org:id(1),userId:id(2),jobId:id(3),addressId:id(4),sessionHash:"a".repeat(64)},c={jobId:s.jobId,addressId:s.addressId,expectedUpdatedAt:rev,position:null},t={job_id:s.jobId,address_id:s.addressId,job_revision:rev,address_revision:rev,job_status:"laukia",job_date:"2026-12-03",address_status:"aktyvus",job_json:JSON.stringify({history:[]}),address_json:JSON.stringify({gpsProtectionEnabled:false})},photo={jobId:s.jobId,addressId:s.addressId,uploadedBy:s.userId,state:"committed",proofMode:"none"};
test("requires own committed photo and matching job revision",()=>{assert.equal(completionPlan(s,c,t,[photo],now).proof.mode,"none");assert.throws(()=>completionPlan(s,c,t,[{...photo,uploadedBy:id(9)}],now),/JOB_OWN_PHOTO_REQUIRED/);assert.throws(()=>completionPlan(s,c,t,[{...photo,trashedAt:now}],now));assert.throws(()=>completionPlan(s,c,{...t,job_revision:now},[photo],now),/COMPLETE_CONFLICT/);assert.throws(()=>completionCommand({...c,role:"admin"}));});
test("GPS policy cannot be bypassed and SQL rechecks current assignment/photos/revisions",()=>{const addr={...t,address_json:JSON.stringify({gpsProtectionEnabled:true,gpsLocationConfirmed:true,gpsReference:"g 1|kaunas",street:"G 1",city:"Kaunas",latitude:54.9,longitude:23.9})};assert.throws(()=>completionPlan(s,c,addr,[photo],now),/GPS_POSITION_INVALID/);const p=completionPlan(s,{...c,position:{latitude:54.9,longitude:23.9,accuracy:10}},addr,[{...photo,proofMode:"gps_live",addressRevision:rev,jobRevision:rev}],now);const b=completionBatch(s,p,id(5),"SELECT ? AS token");assert.match(b[0].sql,/sa_job_account_assignments/);assert.match(b[0].sql,/i.address_revision=\? AND i.job_revision=\?/);assert.match(b[0].sql,/sa_v4_media_write_leases/);for(const q of b)assert.equal((q.sql.match(/\?/g)||[]).length,q.args.length);assert.equal(confirmCompletion([{success:true,meta:{changes:0}},{success:true,meta:{changes:0}},{success:true,results:[]}],p,s),null);});

// Minimal SQLite fixture tests the generated statement batch, not a live D1 database.
import {DatabaseSync} from "node:sqlite";
test("completion SQL writes only an assigned worker's job and atomically denies revoked permission",()=>{
 const db=new DatabaseSync(":memory:");try{
 db.exec(`CREATE TABLE sa_people(id TEXT,organization_id TEXT,status TEXT,data_json TEXT,deleted_at TEXT);CREATE TABLE sa_person_accounts(organization_id TEXT,user_id TEXT,person_id TEXT);CREATE TABLE sa_addresses(id TEXT,organization_id TEXT,data_json TEXT,status TEXT,updated_at TEXT,deleted_at TEXT,archived_at TEXT);CREATE TABLE sa_jobs(id TEXT,organization_id TEXT,address_id TEXT,data_json TEXT,status TEXT,updated_at TEXT,deleted_at TEXT,archived_at TEXT,scheduled_date TEXT);CREATE TABLE sa_job_account_assignments(organization_id TEXT,job_id TEXT,person_id TEXT,user_id TEXT,manager_user_id TEXT);CREATE TABLE sa_photo_metadata(id TEXT,organization_id TEXT,job_id TEXT,address_id TEXT,uploaded_by TEXT,trashed_at TEXT,purged_at TEXT);CREATE TABLE sa_v4_media_uploads(id TEXT,organization_id TEXT,job_id TEXT,address_id TEXT,user_id TEXT,state TEXT,address_revision TEXT,job_revision TEXT,proof_json TEXT);CREATE TABLE sa_v4_media_write_leases(organization_id TEXT,photo_id TEXT);CREATE TABLE sa_activity_log(id TEXT PRIMARY KEY,organization_id TEXT,actor_id TEXT,action TEXT,subject_type TEXT,subject_id TEXT,details_json TEXT);CREATE TABLE actor_state(token TEXT,userId TEXT,organizationId TEXT,role TEXT,permissions_json TEXT);`);
 const insert=(table,...args)=>db.prepare("INSERT INTO "+table+" VALUES("+args.map(()=>"?").join(",")+")").run(...args);
 insert("actor_state",s.sessionHash,s.userId,s.org,"worker",JSON.stringify({jobs:"edit",photos:"edit"}));
 insert("sa_people",id(6),s.org,"aktyvus",JSON.stringify({role:"darbuotojas"}),null);
 insert("sa_person_accounts",s.org,s.userId,id(6));
 insert("sa_addresses",s.addressId,s.org,t.address_json,"aktyvus",rev,null,null);
 insert("sa_jobs",s.jobId,s.org,s.addressId,t.job_json,"laukia",rev,null,null,t.job_date);
 insert("sa_job_account_assignments",s.org,s.jobId,id(6),s.userId,null);
 insert("sa_photo_metadata",id(7),s.org,s.jobId,s.addressId,s.userId,null,null);
 insert("sa_v4_media_uploads",id(7),s.org,s.jobId,s.addressId,s.userId,"committed",rev,rev,JSON.stringify({mode:"none"}));
 const plan=completionPlan(s,c,t,[photo],now),sql="SELECT userId,organizationId,role,permissions_json FROM actor_state WHERE token=?";
 const run=event=>{const b=completionBatch(s,plan,event,sql);db.exec("BEGIN");try{const results=b.map(q=>q.kind==="readback"?{success:true,results:db.prepare(q.sql).all(...q.args)}:{success:true,meta:{changes:Number(db.prepare(q.sql).run(...q.args).changes)}});db.exec("COMMIT");return confirmCompletion(results,plan,s)}catch(e){db.exec("ROLLBACK");throw e}};
 db.exec("UPDATE actor_state SET permissions_json='{\"jobs\":\"view\",\"photos\":\"edit\"}'");assert.equal(run(id(8)),null);
 db.exec("UPDATE actor_state SET permissions_json='{\"jobs\":\"edit\",\"photos\":\"edit\"}'");db.prepare("UPDATE sa_job_account_assignments SET user_id=?").run(id(99));assert.equal(run(id(9)),null);
 db.prepare("UPDATE sa_job_account_assignments SET user_id=?").run(s.userId);
 db.exec("UPDATE sa_photo_metadata SET trashed_at='test'");assert.equal(run(id(10)),null);db.exec("UPDATE sa_photo_metadata SET trashed_at=NULL");
 assert.equal(run(id(11)).status,"atlikta");assert.equal(run(id(12)),null);assert.equal(db.prepare("SELECT count(*) n FROM sa_activity_log").get().n,1);
 assert.equal(JSON.parse(db.prepare("SELECT data_json FROM sa_jobs").get().data_json).completedAt,now);
 }finally{db.close()}
});

 test("rollback can complete a job with 50 owned committed images and still rejects 51 or foreign-only evidence",()=>{
 const photos=Array.from({length:50},(_,i)=>({...photo,id:id(100+i)}));
 assert.equal(completionPlan(s,c,t,photos,now).proof.mode,"none");
 assert.throws(()=>completionPlan(s,c,t,[...photos,photo],now),/COMPLETE_CONFLICT/);
 assert.throws(()=>completionPlan(s,c,t,photos.map(p=>({...p,uploadedBy:id(99)})),now),/JOB_OWN_PHOTO_REQUIRED/);
 });

test("manager and administrator may complete own inspection using the same evidence; regular cleaning stays worker-only",()=>{const manager={...s,role:"manager"},admin={...s,role:"admin"},inspection={...t,job_json:JSON.stringify({type:"patikrinimas",managerId:id(6),history:[]})},adminInspection={...inspection,job_json:JSON.stringify({type:"patikrinimas",instructions:"Atsakingas: Administratorius\nPatikrinti: Laiptinės",history:[]})};assert.throws(()=>completionPlan(manager,c,t,[photo],now),/COMPLETE_DENIED/);assert.throws(()=>completionPlan(manager,c,inspection,[],now),/JOB_OWN_PHOTO_REQUIRED/);assert.equal(completionPlan(manager,c,inspection,[photo],now).proof.mode,"none");assert.throws(()=>completionPlan(admin,c,inspection,[photo],now),/COMPLETE_DENIED/);assert.equal(completionPlan(admin,c,adminInspection,[photo],now).proof.mode,"none");for(const a of [manager,admin]){const p=completionPlan(a,c,a.role==="admin"?adminInspection:inspection,[photo],now);const b=completionBatch(a,p,id(5),"SELECT ? AS token");assert.match(b[0].sql,/patikrinimas/);for(const q of b)assert.equal((q.sql.match(/\?/g)||[]).length,q.args.length);}});

 test("administrator and manager inspection completion executes real SQL exactly once and preserves photo references",()=>{
 for(const role of ["admin","manager"]){
  const actor={...s,role},db=new DatabaseSync(":memory:");try{
  db.exec(`CREATE TABLE sa_people(id TEXT,organization_id TEXT,status TEXT,data_json TEXT,deleted_at TEXT);CREATE TABLE sa_person_accounts(organization_id TEXT,user_id TEXT,person_id TEXT);CREATE TABLE sa_addresses(id TEXT,organization_id TEXT,data_json TEXT,status TEXT,updated_at TEXT,deleted_at TEXT,archived_at TEXT);CREATE TABLE sa_jobs(id TEXT,organization_id TEXT,address_id TEXT,data_json TEXT,status TEXT,updated_at TEXT,deleted_at TEXT,archived_at TEXT,scheduled_date TEXT);CREATE TABLE sa_job_account_assignments(organization_id TEXT,job_id TEXT,person_id TEXT,user_id TEXT,manager_user_id TEXT);CREATE TABLE sa_photo_metadata(id TEXT,organization_id TEXT,job_id TEXT,address_id TEXT,uploaded_by TEXT,trashed_at TEXT,purged_at TEXT);CREATE TABLE sa_v4_media_uploads(id TEXT,organization_id TEXT,job_id TEXT,address_id TEXT,user_id TEXT,state TEXT,address_revision TEXT,job_revision TEXT,proof_json TEXT);CREATE TABLE sa_v4_media_write_leases(organization_id TEXT,photo_id TEXT);CREATE TABLE sa_activity_log(id TEXT PRIMARY KEY,organization_id TEXT,actor_id TEXT,action TEXT,subject_type TEXT,subject_id TEXT,details_json TEXT);CREATE TABLE actor_state(token TEXT,userId TEXT,organizationId TEXT,role TEXT,permissions_json TEXT);`);
  const insert=(table,...args)=>db.prepare("INSERT INTO "+table+" VALUES("+args.map(()=>"?").join(",")+")").run(...args);
  const managerId=id(6),jobJson=JSON.stringify({type:"patikrinimas",worker:"",history:[],...(role==="admin"?{instructions:"Atsakingas: Administratorius\nPatikrinti: Laiptinės"}:{managerId})});
  insert("actor_state",actor.sessionHash,actor.userId,actor.org,role,JSON.stringify({jobs:"edit",photos:"edit"}));
  if(role==="manager"){insert("sa_people",managerId,actor.org,"aktyvus",JSON.stringify({role:"vadybininkas"}),null);insert("sa_person_accounts",actor.org,actor.userId,managerId);insert("sa_job_account_assignments",actor.org,actor.jobId,null,null,actor.userId);}
  insert("sa_addresses",actor.addressId,actor.org,t.address_json,"aktyvus",rev,null,null);
  insert("sa_jobs",actor.jobId,actor.org,actor.addressId,jobJson,"laukia",rev,null,null,t.job_date);
  insert("sa_photo_metadata",id(7),actor.org,actor.jobId,actor.addressId,actor.userId,null,null);
  insert("sa_v4_media_uploads",id(7),actor.org,actor.jobId,actor.addressId,actor.userId,"committed",rev,rev,JSON.stringify({mode:"none"}));
  const plan=completionPlan(actor,c,{...t,job_json:jobJson},[photo],now),sql="SELECT userId,organizationId,role,permissions_json FROM actor_state WHERE token=?";
  const run=event=>{const batch=completionBatch(actor,plan,event,sql);db.exec("BEGIN");try{const results=batch.map(q=>q.kind==="readback"?{success:true,results:db.prepare(q.sql).all(...q.args)}:{success:true,meta:{changes:Number(db.prepare(q.sql).run(...q.args).changes)}});db.exec("COMMIT");return confirmCompletion(results,plan,actor)}catch(e){db.exec("ROLLBACK");throw e}};
  assert.equal(run(id(8)).status,"atlikta");assert.equal(run(id(9)),null);
  const row=db.prepare("SELECT status,scheduled_date,data_json FROM sa_jobs").get(),saved=JSON.parse(row.data_json);assert.equal(row.scheduled_date,t.job_date);assert.equal(saved.completedAt,now);assert.equal(saved.history.at(-1).workAction,"completed");assert.equal(saved.tabelisCompletion,null);assert.equal(db.prepare("SELECT count(*) n FROM sa_activity_log").get().n,1);assert.equal(db.prepare("SELECT count(*) n FROM sa_photo_metadata WHERE job_id=? AND address_id=?").get(actor.jobId,actor.addressId).n,1);
  }finally{db.close()}
 }
 });
