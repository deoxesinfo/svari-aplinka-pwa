import test from 'node:test';
import {preparePerson,linkedProfileEditAllowed,linkedDeparture,linkedRehire} from '../server/person-contract.mjs';
const now="2026-12-01T10:00:00.000Z",draft={"name":"  Žana  ","role":"darbuotojas","status":"aktyvus","position":"valytojas","showPersonnelGroup":false,"employeeCode":"0012","phone":"+370 600 00000","startedAt":"2026-01-01"},old={"id":"p1","name":"Žana","role":"darbuotojas","status":"aktyvus","position":"valytojas","showPersonnelGroup":false,"employeeCode":"0012","phone":"+370 600 00000","startedAt":"2026-01-01","createdAt":"2025-01-01T00:00:00.000Z","updatedAt":"2026-12-01T10:00:00.000Z","employmentPeriods":[{"startedAt":"2026-01-01"}]},archived={"id":"p1","name":"Žana","role":"darbuotojas","status":"nebedirba","position":"valytojas","showPersonnelGroup":false,"employeeCode":"0012","phone":"+370 600 00000","startedAt":"2026-01-01","createdAt":"2025-01-01T00:00:00.000Z","updatedAt":"2026-12-01T10:00:00.000Z","employmentPeriods":[{"startedAt":"2026-01-01","endedAt":"2026-11-01"}],"endedAt":"2026-11-01"};
function expect(v){if(!v)throw Error("assertion failed");}
function fails(fn,code){let error;try{fn()}catch(e){error=e;}expect(error?.message===code);}
const create=data=>preparePerson({action:"create",data},[],"new-id",now);
test("create preserves leading zeros and group visibility",()=>{const p=create(draft);expect(p.data.name==="Žana"&&p.data.employeeCode==="0012"&&p.data.showPersonnelGroup===false&&p.data.employmentPeriods[0].startedAt==="2026-01-01");});
test("unknown role or account privilege injection rejected",()=>fails(()=>create({...draft,role:"admin"}),"PERSON_ROLE_STATUS_INVALID"));
test("unexpected password and organization fields rejected",()=>fails(()=>create({...draft,password:"secret",organizationId:"other"}),"PERSON_FIELD_INVALID"));
test("invalid employee code rejected",()=>fails(()=>create({...draft,employeeCode:"ABC"}),"PERSON_CODE_INVALID"));
test("invalid phone rejected",()=>fails(()=>create({...draft,phone:"abc"}),"PERSON_PHONE_INVALID"));
test("impossible date rejected",()=>fails(()=>create({...draft,startedAt:"2026-02-31"}),"PERSON_DATE_INVALID"));
test("new working person can have unknown start, later fill without invented history",()=>{const p=create({...draft,startedAt:undefined});expect(!Object.hasOwn(p.data,"startedAt")&&p.data.employmentPeriods.length===0);const previous={id:p.id,updatedAt:p.updatedAt,...p.data};const u=preparePerson({action:"update",id:p.id,expectedUpdatedAt:p.updatedAt,data:{...draft,startedAt:"2026-01-01"}},[previous],"unused",now);expect(u.data.employmentPeriods.length===1&&u.data.employmentPeriods[0].startedAt==="2026-01-01"&&linkedProfileEditAllowed(previous,u));});
test("archive requires end date",()=>fails(()=>preparePerson({action:"archive",id:"p1",expectedUpdatedAt:now,endedAt:""},[old],"unused",now),"PERSON_END_REQUIRED"));
test("archive preserves same profile and all personnel fields",()=>{const p=preparePerson({action:"archive",id:"p1",expectedUpdatedAt:now,endedAt:"2026-11-01"},[old],"unused",now);expect(p.id==="p1"&&p.status==="nebedirba"&&p.data.employeeCode==="0012"&&p.data.showPersonnelGroup===false&&p.data.employmentPeriods[0].endedAt==="2026-11-01");});
test("rehire appends period without changing original creation date",()=>{const p=preparePerson({action:"update",id:"p1",expectedUpdatedAt:now,data:{...draft,startedAt:"2026-12-01"}},[archived],"unused",now);expect(p.id==="p1"&&p.data.createdAt===old.createdAt&&p.data.employmentPeriods.length===2&&p.data.employmentPeriods[1].startedAt==="2026-12-01"&&Date.parse(p.updatedAt)>Date.parse(now));});
test("rehire cannot overlap earlier period",()=>fails(()=>preparePerson({action:"update",id:"p1",expectedUpdatedAt:now,data:{...draft,startedAt:"2026-11-01"}},[archived],"unused",now),"PERSON_REHIRE_DATE_INVALID"));
test("stale revision rejected",()=>fails(()=>preparePerson({action:"update",id:"p1",expectedUpdatedAt:"old",data:draft},[old],"unused",now),"PERSON_CONFLICT"));
test("duplicate Lithuanian name rejected",()=>fails(()=>preparePerson({action:"create",data:{...draft,name:"ŽANA",employeeCode:"0013"}},[old],"new-id",now),"PERSON_DUPLICATE_NAME"));
test("duplicate personnel code rejected",()=>fails(()=>preparePerson({action:"create",data:{...draft,name:"Kita"}},[old],"new-id",now),"PERSON_DUPLICATE_CODE"));
test("candidate no invented hire date",()=>{const p=create({name:"Kandidatas",role:"kandidatas",status:"kandidatas"});expect(p.data.employmentPeriods.length===0&&!Object.hasOwn(p.data,"startedAt"));});
test("hard delete not supported",()=>fails(()=>preparePerson({action:"delete",id:"p1"},[old],"unused",now),"PERSON_COMMAND_INVALID"));

test("active personnel may retain an end date without status change",()=>{const p=create({...draft,endedAt:"2026-12-31"});expect(p.status==="aktyvus"&&p.data.endedAt==="2026-12-31");});
test("editing former personnel may clear unknown end date",()=>{const p=preparePerson({action:"update",id:"p1",expectedUpdatedAt:now,data:{...draft,status:"nebedirba"}},[archived],"unused",now);expect(p.status==="nebedirba"&&!Object.hasOwn(p.data,"endedAt"));});

test("linked profile permits contact/notes only without changing identity",()=>{const p=preparePerson({action:"update",id:old.id,expectedUpdatedAt:now,data:{...draft,notes:"Updated",phone:"+370 611 11111"}},[old],"unused",now);expect(linkedProfileEditAllowed(old,p));});
test("linked profile display-name edit preserves immutable ID",()=>{const p=preparePerson({action:"update",id:old.id,expectedUpdatedAt:now,data:{...draft,name:"Kita"}},[old],"unused",now);expect(linkedProfileEditAllowed(old,p)&&p.id===old.id&&p.data.name==="Kita"&&p.data.role===old.role);});
test("linked profile dates remain guarded",()=>{const p=preparePerson({action:"update",id:old.id,expectedUpdatedAt:now,data:{...draft,startedAt:"2026-02-01"}},[old],"unused",now);expect(!linkedProfileEditAllowed(old,p));});
test("linked archive remains guarded",()=>{const p=preparePerson({action:"archive",id:old.id,expectedUpdatedAt:now,endedAt:"2026-11-01"},[old],"unused",now);expect(!linkedProfileEditAllowed(old,p));});

test("purge only archived with explicit confirmation",()=>{
 const cmd={action:"purge",id:archived.id,expectedUpdatedAt:now,confirmation:"PAŠALINTI"};
 expect(preparePerson(cmd,[archived],"unused",now).action==="purge");
 fails(()=>preparePerson(cmd,[old],"unused",now),"PERSON_PURGE_INVALID");
 fails(()=>preparePerson({...cmd,confirmation:""},[archived],"unused",now),"PERSON_PURGE_INVALID");
});

test("account-only departure permits explicit archive and status update; identity changes still blocked",()=>{const a=preparePerson({action:"archive",id:old.id,expectedUpdatedAt:now,endedAt:"2026-12-01"},[old],"unused",now);expect(linkedDeparture(old,a));const b=preparePerson({action:"update",id:old.id,expectedUpdatedAt:now,data:{...draft,status:"nebedirba"}},[old],"unused",now);expect(linkedDeparture(old,b)&&!!b.data.endedAt);expect(!linkedDeparture(old,{...b,data:{...b.data,name:"Changed"}}));});
