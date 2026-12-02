import test from 'node:test';
import {canScopedRead,scopeRequest,scopedQuery,projectScoped,scopePage} from '../server/scoped-core-contract.mjs';
const worker={"ok":true,"role":"worker","user":{"id":"u"},"organization":{"id":"o"},"permissions":{"jobs":"view","calendar":"edit","addresses":"view","people":"view","overview":"view"}},manager={"ok":true,"role":"manager","user":{"id":"u"},"organization":{"id":"o"},"permissions":{"jobs":"view","calendar":"edit","addresses":"view","people":"view","overview":"view"}},input={"kind":"jobs","module":"jobs","after":null,"id":null},auth="SELECT ? AS token,'u' AS userId,'o' AS organizationId,'worker' AS role,'{\"jobs\":\"view\"}' AS permissions_json";
const q=(p=worker,i=input)=>scopedQuery(p,i,"hash",auth,"2026-12-02");
function expect(v){if(!v)throw Error("assertion failed");}
function fails(fn){let e;try{fn()}catch(err){e=err}expect(!!e);}
test("worker own assigned jobs only",()=>{const r=q();expect(r.sql.includes("a.person_id=actor.person_id")&&r.sql.includes("a.user_id IS NULL OR a.user_id=actor.user_id")&&!r.sql.includes("$.worker"));});
test("manager assigned via manager person ID only",()=>{const r=q(manager);expect(r.sql.includes("$.managerId")&&r.sql.includes("a.manager_user_id IS NULL OR a.manager_user_id=actor.user_id"));});
test("query rechecks current role and session",()=>{const r=q();expect(r.args.slice(0,6).join(",")==="hash,u,o,worker,$.jobs,darbuotojas"&&r.sql.includes("x.role=?")&&r.sql.includes("x.permissions_json"));});
test("no permission denies even with valid assignment",()=>fails(()=>q({...worker,permissions:{jobs:"none"}})));
test("calendar permission cannot fetch jobs module",()=>expect(!canScopedRead({...worker,permissions:{calendar:"edit"}},"jobs","jobs")&&canScopedRead({...worker,permissions:{calendar:"edit"}},"jobs","calendar")));
test("manager schedules explicitly denied",()=>fails(()=>q(manager,{...input,kind:"schedules",module:"calendar"})));
test("unapproved collection denied",()=>fails(()=>scopeRequest([["collection","recruitmentLinks"],["module","people"]])));
test("unknown and duplicate input denied",()=>{fails(()=>scopeRequest([["collection","jobs"],["module","jobs"],["organization","foreign"]]));fails(()=>scopeRequest([["collection","jobs"],["module","jobs"],["module","calendar"]]));});
test("detail target cannot override assigned scope",()=>{const r=q(worker,{...input,id:"other-job"});expect(r.sql.includes("a.person_id=actor.person_id")&&r.sql.includes("j.id=?")&&r.args.at(-2)==="other-job"&&r.args.at(-1)===2);});
test("cursor injection rejected and bound valid cursor",()=>{fails(()=>scopeRequest([["collection","jobs"],["module","jobs"],["after","' OR 1=1"]]));const r=q(worker,{...input,after:"j100"});expect(r.sql.includes("j.id COLLATE BINARY > ?")&&r.args.at(-2)==="j100");});
test("address requires explicit grant or assignment",()=>{const r=q(worker,{...input,kind:"addresses",module:"addresses"});expect(r.sql.includes("sa_address_account_access")&&r.sql.includes("aa.person_id=actor.person_id")&&r.sql.includes("a.person_id=actor.person_id"));});
test("manager address not granted by unrelated worker address assignment",()=>{const r=q(manager,{...input,kind:"addresses",module:"addresses"});expect(!r.sql.includes("sa_address_assignments")&&r.sql.includes("sa_address_account_access")&&r.sql.includes("$.managerId"));});
test("own personnel record only",()=>expect(q(worker,{...input,kind:"people",module:"people"}).sql.includes("p.id=actor.person_id")));
test("archive and deleted records excluded",()=>expect(q().sql.includes("j.deleted_at IS NULL AND j.archived_at IS NULL")&&q().sql.includes("d.archived_at IS NULL")));
test("inactive and former personnel denied in SQL",()=>expect(q().sql.includes("p.status IN('aktyvus','atostogos')")&&q().sql.includes("p.deleted_at IS NULL")));
test("job projection removes private notes and history",()=>{const x=projectScoped("jobs",{id:"j",status:"laukia",notes:"private",history:[],comments:[],worker:"Other",managerId:"m"});expect(JSON.stringify(x)==='{"id":"j","status":"laukia"}');});
test("address projection excludes access codes and internal notes",()=>{const x=projectScoped("addresses",{id:"a",street:"Test",accessCode:"secret",notes:"private"});expect(!Object.hasOwn(x,"accessCode")&&!Object.hasOwn(x,"notes"));});
test("person projection excludes phone and employment history",()=>{const x=projectScoped("people",{id:"p",name:"Test",phone:"secret",employmentPeriods:[],notes:"private"});expect(JSON.stringify(x)==='{"id":"p","name":"Test"}');});
test("overview returns aggregate only",()=>{const x=scopePage({...input,kind:"overview",module:"overview"},{success:true,results:[{id:"a",status:"laukia",date:"2026-12-01"},{id:"b",status:"atlikta",date:"2026-12-02"}]},(k,r)=>r,"2026-12-02");expect(x.summary.all===2&&x.summary.done===1&&x.summary.overdue===1&&!Object.hasOwn(x,"jobs"));});
test("detail response wrong row rejected",()=>fails(()=>scopePage({...input,id:"j1"},{success:true,results:[{id:"j2"}]},(k,r)=>r)));
test("failed query never returns empty success",()=>fails(()=>scopePage(input,{success:false,results:[]},(k,r)=>r)));
test("page next cursor uses returned row",()=>{const r=scopePage(input,{success:true,results:Array.from({length:101},(_,i)=>({id:"j"+String(i).padStart(3,"0")}))},(k,r)=>r);expect(r.items.length===100&&r.next==="j099");});
