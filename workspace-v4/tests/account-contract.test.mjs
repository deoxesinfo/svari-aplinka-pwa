import test from 'node:test';
import {prepareAccount,readAccount} from '../server/account-contract.mjs';
const ids={"user":"00000000-0000-4000-8000-000000000003","event":"00000000-0000-4000-8000-000000000004"},actor={"id":"00000000-0000-4000-8000-000000000001","org":"00000000-0000-4000-8000-000000000002"},person={"id":"00000000-0000-4000-8000-000000000005","role":"darbuotojas","status":"aktyvus","name":"Test","updatedAt":"rev"},now="2026-12-02T10:00:00Z",target={"userId":"00000000-0000-4000-8000-000000000003","role":"worker","state":"active","email":"test@example.com","revision":"00000000-0000-4000-8000-000000000004"},prepare={"action":"prepare","personId":"00000000-0000-4000-8000-000000000005","email":" Test@Example.com "};
const cmd=(action,extra={})=>({action,userId:target.userId,revision:target.revision,...extra}),go=(c=prepare,t=target,p=person)=>prepareAccount(c,actor,t,p,ids,now);
function expect(v){if(!v)throw Error("assertion failed");}
function rejects(fn,code){let e;try{fn()}catch(err){e=err}expect(e?.message===code);}
test("pending account derives role and all none",()=>{const p=go();expect(p.role==="worker"&&p.email==="test@example.com"&&Object.values(p.permissions).every(v=>v==="none"));});
test("manager derives role",()=>expect(go(prepare,target,{...person,role:"vadybininkas"}).role==="manager"));
test("candidate or former employee denied",()=>{rejects(()=>go(prepare,target,{...person,role:"kandidatas"}),"ACCOUNT_PERSON_INVALID");rejects(()=>go(prepare,target,{...person,status:"nebedirba"}),"ACCOUNT_PERSON_INVALID");});
test("injected admin role denied",()=>rejects(()=>go({...prepare,role:"admin"}),"ACCOUNT_COMMAND_INVALID"));
test("client password and tenant denied",()=>rejects(()=>go({...prepare,password:"secret",org:"foreign"}),"ACCOUNT_COMMAND_INVALID"));
test("invalid email denied",()=>rejects(()=>go({...prepare,email:"x@sa.invalid"}),"ACCOUNT_EMAIL_INVALID"));
test("permissions default missing modules to none",()=>expect(go(cmd("permissions",{permissions:{jobs:"view"}})).permissions.calendar==="none"));
test("invalid permission denied",()=>rejects(()=>go(cmd("permissions",{permissions:{jobs:"admin"}})),"ACCOUNT_PERMISSIONS_INVALID"));
test("self account privilege cannot be written",()=>rejects(()=>go(cmd("permissions",{permissions:{account:"edit"}})),"ACCOUNT_PERMISSIONS_INVALID"));
test("admin cannot be targeted",()=>rejects(()=>go(cmd("suspend"),{...target,role:"admin"}),"ACCOUNT_CONFLICT"));
test("self cannot be targeted",()=>rejects(()=>go({...cmd("delete",{confirmation:"test@example.com"}),userId:actor.id},{...target,userId:actor.id}),"ACCOUNT_CONFLICT"));
test("stale revision denied",()=>rejects(()=>go({...cmd("suspend"),revision:"old"}),"ACCOUNT_CONFLICT"));
test("restore only suspended accounts",()=>{rejects(()=>go(cmd("restore")),"ACCOUNT_STATE_INVALID");expect(go(cmd("restore"),{...target,state:"suspended"}).action==="restore");});
test("deleted accounts cannot be restored implicitly",()=>rejects(()=>go(cmd("restore"),{...target,state:"deleted"}),"ACCOUNT_DELETED"));
test("deletion exact email confirmation",()=>{rejects(()=>go(cmd("delete",{confirmation:"wrong@example.com"})),"ACCOUNT_CONFIRMATION_INVALID");expect(go(cmd("delete",{confirmation:"Test@example.com"})).action==="delete");});
test("pending account never shown as activated",()=>{const row={user_id:ids.user,person_id:person.id,role:"worker",active:1,activation_required:1,activation_completed_at:null,password_set:0,email:"test@example.com",display_name:"Test",revision:ids.event,permissions_json:'{}'};const a=readAccount(row);expect(a.state==="pending"&&a.awaitingPassword&&!a.confirmed&&!Object.hasOwn(a,"password_hash"));});

test("legacy deleted account can release still-reserved email but released identity cannot be restored",()=>{const legacy={...target,state:"deleted"};expect(go(cmd("delete",{confirmation:target.email}),legacy).expectedState==="deleted");rejects(()=>go(cmd("delete",{confirmation:target.email}),{...legacy,email:""}),"ACCOUNT_DELETED");});

test("director or manager title does not silently create worker credentials",()=>{for(const title of ["Direktorė","Vadybininkė"]){rejects(()=>go(prepare,target,{...person,positionTitle:title}),"ACCOUNT_ROLE_MISMATCH");}expect(go({...prepare,staffRole:"director"},target,{...person,role:"vadybininkas",positionTitle:"Direktorė"}).role==="manager");});
test("explicit linked role change retains permissions and rejects stale or admin target",()=>{const t={...target,personId:person.id,permissions:{jobs:"edit",calendar:"view"}},c=cmd("role_change",{staffRole:"director",personRevision:person.updatedAt});const p=go(c,t,{...person,positionTitle:"Direktorė"});expect(p.nextRole==="manager"&&p.personRole==="vadybininkas"&&p.previousPermissions.jobs==="edit"&&p.previousPermissions.calendar==="view");rejects(()=>go({...c,personRevision:"stale"},t,person),"ACCOUNT_CONFLICT");rejects(()=>go(c,{...t,role:"admin"},person),"ACCOUNT_CONFLICT");rejects(()=>go({...c,staffRole:"admin"},t,person),"ACCOUNT_CONFLICT");});
