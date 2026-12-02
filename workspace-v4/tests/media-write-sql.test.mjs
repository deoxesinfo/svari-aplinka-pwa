import test from 'node:test';
import {objectKeys,targetQuery,reserveQuery,receiptQuery,commitBatch,confirmCommit} from '../server/media-write-sql.mjs';
const ctx={"mediaMode":"test","org":"10000000-0000-4000-8000-000000000001","userId":"10000000-0000-4000-8000-000000000002","jobId":"10000000-0000-4000-8000-000000000003","addressId":"10000000-0000-4000-8000-000000000004","role":"worker","sessionHash":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"},p={"id":"10000000-0000-4000-8000-000000000005","requestId":"10000000-0000-4000-8000-000000000006","sha256":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb","thumbSha256":"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc","tag":"po","addressRevision":"a-rev","jobRevision":"j-rev","now":"2026-12-02T10:00:00Z","mimeType":"image/webp","thumbMimeType":"image/webp","byteSize":1000,"thumbByteSize":100,"width":1600,"height":1200,"thumbWidth":400,"thumbHeight":300,"proof":{"mode":"gps_live","radius":50,"distanceMeters":1,"accuracyMeters":10}},auth="SELECT ? AS token,'u' AS userId,'o' AS organizationId,'worker' AS role,'{}' AS permissions_json";
function expect(v){if(!v)throw Error("assertion failed");}
function fails(fn,code){let e;try{fn()}catch(err){e=err}expect(e?.message===code);}
test("private keys generated only from validated IDs",()=>expect(objectKeys(ctx.org,p.id,"test").full==="sa-v3-test/"+ctx.org+"/"+p.id+"/full"));
test("key traversal denied",()=>fails(()=>objectKeys(ctx.org,"../other","test"),"MEDIA_ID_INVALID"));
test("worker scope current person and account ID",()=>expect(targetQuery(ctx,auth).sql.includes("a.person_id=actor.person_id")&&targetQuery(ctx,auth).sql.includes("a.user_id IS NULL OR a.user_id=actor.user_id")));
test("manager scope canonical manager ID",()=>expect(targetQuery({...ctx,role:"manager"},auth).sql.includes("$.managerId")));
test("both photo and jobs edit permission required",()=>expect(targetQuery(ctx,auth).sql.includes("'$.photos')='edit'")&&targetQuery(ctx,auth).sql.includes("'$.jobs')='edit'")));
test("read permission does not require edit",()=>expect(targetQuery(ctx,auth,"read").sql.includes("'$.photos') IN('view','edit')")));
test("reservation bounds quota and legacy pending slots in same statement",()=>{const r=reserveQuery(ctx,p,auth);expect(r.sql.includes("purged_at IS NULL")&&r.sql.includes("sa_photo_upload_intents")&&r.sql.includes("state='pending')<15")&&r.sql.includes("ON CONFLICT DO NOTHING")&&r.args.length===(r.sql.match(/\?/g)||[]).length)});
test("reservation checks current revisions",()=>expect(reserveQuery(ctx,p,auth).sql.includes("target.address_revision=? AND target.job_revision=?")));
test("invalid content hash denied",()=>fails(()=>reserveQuery(ctx,{...p,sha256:"invalid"},auth),"MEDIA_PLAN_INVALID"));
test("retry receipt reauthorizes and excludes trash",()=>{const r=receiptQuery(ctx,p.requestId,auth);expect(r.sql.includes("t.job_revision=i.job_revision")&&r.sql.includes("m.trashed_at IS NULL")&&r.args.includes(ctx.sessionHash));});
test("commit preserves session scope and reservation identity",()=>{const r=commitBatch(ctx,p,auth);expect(r[0].sql.includes("target.address_revision=i.address_revision")&&r[0].sql.includes("i.request_id=?")&&r[0].args.includes(ctx.sessionHash))});
test("commit only metadata and receipt then readback",()=>expect(commitBatch(ctx,p,auth).map(x=>x.kind).join(",")==="metadata,receipt,readback"));
test("commit zero rows conflict",()=>expect(confirmCommit([{success:true,meta:{changes:0}},{success:true,meta:{changes:0}},{success:true,results:[]}]).conflict));
test("unconfirmed partial write rejected",()=>fails(()=>confirmCommit([{success:true,meta:{changes:1}},{success:true,meta:{changes:0}},{success:true,results:[]}]),"MEDIA_COMMIT_UNCONFIRMED"));
test("committed receipt verified",()=>expect(confirmCommit([{success:true,meta:{changes:1}},{success:true,meta:{changes:1}},{success:true,results:[{id:p.id,state:"committed"}]}]).receipt.id===p.id));
