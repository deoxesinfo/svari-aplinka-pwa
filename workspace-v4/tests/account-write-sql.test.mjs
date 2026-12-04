import test from 'node:test';
import {buildAccountBatch,confirmAccountBatch} from '../server/account-write-sql.mjs';
const p={"action":"prepare","org":"o","actor":"a","user":"u","event":"e","now":"2026-12-02T10:00:00Z","email":"test@example.com","name":"Test","role":"worker","personId":"p","personRevision":"rev","personRole":"darbuotojas","personStatus":"aktyvus"},a="SELECT ? AS token,'a' AS userId,'o' AS organizationId,'admin' AS role";
const plan=(action)=>({...p,action,expectedRevision:"rev",permissions:Object.fromEntries(Array.from({length:13},(_,i)=>["m"+i,"none"]))}),build=(action)=>buildAccountBatch(plan(action),"hash",a),success=b=>b.map(s=>s.kind==="readback"?{success:true,results:[{user_id:"u"}]}:{success:true,meta:{changes:s.kind==="permissions"?13:s.kind==="sessions"||s.kind==="tokens"?0:1}});
function expect(v){if(!v)throw Error("assertion failed");}
function fails(fn){let e;try{fn()}catch(err){e=err}expect(!!e);}
test("prepare has atomic identity link and audit",()=>expect(build("prepare").map(s=>s.kind).join(",")==="audit,user,membership,directory,personLink,lifecycle,readback"));
test("prepare is passwordless and requires activation",()=>expect(build("prepare")[1].sql.includes("NULL,NULL")&&build("prepare")[3].sql.includes("1,NULL")));
test("prepare validates actual person revision and unlinked profile",()=>expect(build("prepare")[0].sql.includes("NOT EXISTS(SELECT 1 FROM sa_person_accounts")&&build("prepare")[0].args.includes("rev")));
test("permission write is scoped and revokes sessions",()=>expect(build("permissions").some(s=>s.kind==="sessions")&&build("permissions")[1].sql.includes("ON CONFLICT(organization_id,user_id,module)")));
test("suspend revokes tokens and sessions",()=>expect(build("suspend").some(s=>s.kind==="tokens")&&build("suspend").find(s=>s.kind==="membership").args[0]===0));
test("restore retains permissions and clears suspension",()=>expect(build("restore").find(s=>s.kind==="membership").args[0]===1&&build("restore").find(s=>s.kind==="user").args.slice(0,2).every(v=>v===null)&&!build("restore").some(s=>s.kind==="permissions")));
test("delete preserves historical identity, releases email and detaches only live personnel link",()=>{const b=build("delete");expect(b.filter(s=>/^DELETE/.test(s.sql)).every(s=>s.sql.startsWith("DELETE FROM sa_person_accounts"))&&b.find(s=>s.kind==="user").args[1]===p.now&&b.find(s=>s.kind==="user").sql.includes("password_hash=NULL")&&b.some(s=>s.kind==="push"));});
test("non-admin target and current revision checked",()=>expect(build("suspend")[0].sql.includes("m.role IN('worker','manager')")&&build("suspend")[0].sql.includes("m.user_id<>?")&&build("suspend")[0].args.includes("rev")));
test("complete batch confirmed",()=>{const b=build("prepare");expect(confirmAccountBatch(b,success(b),"prepare").conflict===false)});
test("no audit means no changes",()=>{const b=build("delete");expect(confirmAccountBatch(b,b.map(s=>s.kind==="readback"?{success:true,results:[]}:{success:true,meta:{changes:0}}),"delete").conflict)});
test("partial permission write rejected",()=>{const b=build("permissions"),r=success(b);r[1].meta.changes=12;fails(()=>confirmAccountBatch(b,r,"permissions"));});
test("missing identity link rejected",()=>{const b=build("prepare"),r=success(b);r[4].meta.changes=0;fails(()=>confirmAccountBatch(b,r,"prepare"));});
