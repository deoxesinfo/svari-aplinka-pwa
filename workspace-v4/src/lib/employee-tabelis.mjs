import {monthDays,monthWeeks,dayIsOff} from "./tabelis-report.mjs";
import {workDay,activeMisses} from "./job-day-outcomes.mjs";
import {effectiveRouteAccess} from "./route-permissions.mjs";
export const ATTENDANCE_CODES=Object.freeze({D:"Dirba",PD:"Pusė darbo dienos (0,5)",A:"Atostogos",L:"Liga",M:"Mamadienis / tėvadienis",K:"Kita",N:"Nėra darbe be pateisinamos priežasties",G:"Buvo darbe neblaivus",AT:"Atleistas"});
export const ATTENDANCE_COLORS=Object.freeze({D:"#d0efde",PD:"#e1f1e7",A:"#dbeafe",L:"#fff1b7",M:"#cdeee9",K:"#f5e1c9",N:"#fbe4e9",G:"#eadcf7",AT:"#e5e7eb"});
export const FIRST_MONTH="2026-12";
export function employeeTabelisAccess(s){return effectiveRouteAccess(s,"employeeTabelis");}
export function validAttendanceMonth(month){return typeof month==="string"&&month>=FIRST_MONTH&&monthDays(month).length>0;}
export function attendanceDay(value){return typeof value==="string"&&/^20\d{2}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+"T00:00:00Z"))&&new Date(value+"T00:00:00Z").toISOString().slice(0,10)===value;}
export function employmentPeriods(p){const periods=Array.isArray(p.employmentPeriods)?p.employmentPeriods.filter(x=>x&&(!x.startedAt||attendanceDay(x.startedAt))&&(!x.endedAt||attendanceDay(x.endedAt))&&(!x.startedAt||!x.endedAt||x.startedAt<=x.endedAt)):[];if(periods.length)return periods;return p.startedAt||p.endedAt?[{startedAt:p.startedAt||null,endedAt:p.endedAt||null}]:[];}
export function employmentAt(p,day){const periods=employmentPeriods(p);if(!periods.length)return ["aktyvus","atostogos"].includes(p.status)&&!p.deletedAt?"unknown":"outside";if(periods.some(x=>(!x.startedAt||day>=x.startedAt)&&(!x.endedAt||day<=x.endedAt)))return "employed";if(periods.some(x=>x.endedAt&&x.endedAt<day))return "departed";return "outside";}
// Automatic attendance is a read-only derivation; no duplicate writes or scheduling.
const eventDay=h=>attendanceDay(h?.workDay)?h.workDay:typeof h?.at==="string"&&Number.isFinite(Date.parse(h.at))?workDay(h.at):null;
const stampDay=v=>typeof v==="string"&&Number.isFinite(Date.parse(v))?workDay(v):null;
const action=h=>h.workAction??h.auditAction;
export function attendanceJobEvidence(j,days,today){
 if(!attendanceDay(j.date)||!j.id)return [];
 const history=Array.isArray(j.history)?j.history:[],transfers=history.filter(h=>action(h)==="transfer"&&eventDay(h)).sort((a,b)=>String(a.at??eventDay(a)).localeCompare(String(b.at??eventDay(b))));
 const completionEvent=history.filter(h=>action(h)==="completed").at(-1),completionLink=history.filter(h=>action(h)==="tabelisLinked"&&h.target==="completion").at(-1),planLink=history.filter(h=>action(h)==="tabelisLinked"&&h.target==="plan").at(-1);
 const completion=j.status==="atlikta"?stampDay(j.completedAt):null,actual=j.tabelisCompletion?.personId??completionEvent?.personId??completionLink?.personId??j.assignedPersonId??j.retainedPersonId;
 const partial=j.tabelisCompletion?.partialEntrances===true||j.tabelisCompletion?.partialTerritory===true;
 const current=j.assignedPersonId??j.retainedPersonId??j.tabelisPlan?.personId??planLink?.personId??null;
 const ownerOn=day=>{let owner=transfers.length?transfers[0].fromPersonId??j.tabelisPlan?.personId??planLink?.personId??null:current;for(const h of transfers)if(eventDay(h)<=day)owner=h.personId??null;return owner;};
 const archived=stampDay(j.archivedAt),deleted=stampDay(j.deletedAt),removed=[archived,deleted].filter(Boolean).sort()[0]??null;
 const misses=activeMisses({...j,history:history.map(h=>({...h,workAction:action(h)}))});
 const result=[];
 for(const day of days){if(day>today)continue;
  // A later completion never changes an earlier incomplete day into a worked day.
  if(completion===day&&actual&&(!removed||removed>=day)){result.push({personId:actual,day,kind:partial?"partial":"complete"});}
  // Respect recorded reassignment on its actual day. Cancelled or removed work is no longer an obligation.
  if(j.date<=day&&(!completion||completion>=day)&&(!removed||removed>day)&&!(j.removed&&!removed)){
   const owner=ownerOn(day);
   if(owner&&!(completion===day&&actual===owner))result.push({personId:owner,day,kind:"outstanding"});
  }
  // An explicit missed outcome stays a blocker even if another job was completed.
  for(const h of misses)if(h.workDay===day){const owner=h.personId??ownerOn(day);if(owner)result.push({personId:owner,day,kind:"outstanding"});}
 }
 return result;
}
export function employeeStatus(p,day,event,ev,today=day){if(event&&event.code!==null&&Object.hasOwn(ATTENDANCE_CODES,event.code)&&event.code!=="AT")return event.code;const employment=employmentAt(p,day);if(employment==="departed")return "AT";return day<=today&&["employed","unknown"].includes(employment)&&ev?.complete.size>0&&!ev.outstanding.size&&!ev.partial.size?"D":"";}
export const workedDays=t=>(t?.D??0)+(t?.PD??0);
export const ATTENDANCE_NOTE_MAX=160;
export function attendanceNote(code,note){if(code!=="K"){if(note!==undefined)throw Error("ATTENDANCE_NOTE_INVALID");return "";}if(typeof note!=="string"||!note.trim()||note.trim().length>ATTENDANCE_NOTE_MAX||/[\u0000-\u001f\u007f]/.test(note))throw Error("ATTENDANCE_NOTE_INVALID");return note.trim();}
export function validateAttendanceCommand(c,today){if(!c||Object.keys(c).sort().join(",")!==(c.code==="K"?"code,day,expectedId,note,personId":"code,day,expectedId,personId")||typeof c.personId!=="string"||!c.personId||c.personId.length>128||!attendanceDay(c.day)||c.day.slice(0,7)<FIRST_MONTH||c.day>String(Number(today.slice(0,4))+1)+"-12-31"||c.expectedId!==null&&!(typeof c.expectedId==="string"&&/^[a-f0-9-]{36}$/i.test(c.expectedId))||c.code!==null&&(!Object.hasOwn(ATTENDANCE_CODES,c.code)||c.code==="AT")||c.day>today&&["D","PD","N","G"].includes(c.code))throw Error("ATTENDANCE_INVALID");const note=attendanceNote(c.code,c.note);return c.code==="K"?{...c,note}:c;}
export function validateAttendanceBatch(c,today){
 if(!c||Object.keys(c).sort().join(",")!=="commands"||!Array.isArray(c.commands)||!c.commands.length||c.commands.length>31)throw Error("ATTENDANCE_INVALID");
 const commands=c.commands.map(x=>validateAttendanceCommand(x,today)),first=commands[0];
 if(commands.some(x=>x.personId!==first.personId||x.day.slice(0,7)!==first.day.slice(0,7)||x.code!==first.code||x.note!==first.note)||new Set(commands.map(x=>x.day)).size!==commands.length)throw Error("ATTENDANCE_INVALID");
 return commands;
}
export function employeeReport(people,jobs,events,month,today,filters={}){
 const days=monthDays(month),byId=new Map(people.filter(p=>p.role!=="kandidatas"&&p.status!=="kandidatas").map(p=>[p.id,p])),latest=new Map(),evidence=new Map();
 for(const event of events){if(!byId.has(event.personId)&&event.person?.id===event.personId)byId.set(event.personId,{...event.person,status:"nebedirba",deletedAt:true});latest.set(event.personId+":"+event.day,event);}
 const add=(id,day,kind,job)=>{if(!id||!days.includes(day))return;const key=id+":"+day;if(!evidence.has(key))evidence.set(key,{done:new Set(),incoming:new Set(),outgoing:new Set(),complete:new Set(),partial:new Set(),outstanding:new Set()});evidence.get(key)[kind].add(job);};
 for(const j of jobs){for(const x of attendanceJobEvidence(j,days,today))add(x.personId,x.day,x.kind,j.id);if(j.deletedAt||j.removed)continue;if(j.status==="atlikta"&&j.completedAt&&Number.isFinite(Date.parse(j.completedAt)))add(j.tabelisCompletion?.personId??j.assignedPersonId??j.retainedPersonId,workDay(j.completedAt),"done",j.id);for(const h of j.history??[])if(h.workAction==="transfer"&&h.fromPersonId&&h.personId&&h.fromPersonId!==h.personId){const day=attendanceDay(h.workDay)?h.workDay:typeof h.at==="string"&&Number.isFinite(Date.parse(h.at))?workDay(h.at):null;add(h.fromPersonId,day,"outgoing",j.id);add(h.personId,day,"incoming",j.id);}}
 const rows=[...byId.values()].filter(p=>{const archived=p.status==="nebedirba"||!!p.deletedAt,participates=days.some(d=>["employed","unknown"].includes(employmentAt(p,d))||latest.has(p.id+":"+d)||evidence.has(p.id+":"+d));return (!filters.person||p.id===filters.person)&&(!filters.position||positionLabel(p)===filters.position)&&(filters.archive==="archived"?archived:filters.archive==="all"?true:participates);}).sort((a,b)=>a.name.localeCompare(b.name,"lt")).map(person=>{const totals=Object.fromEntries(Object.keys(ATTENDANCE_CODES).map(k=>[k,0]));let incoming=0,outgoing=0,done=0;const cells=Object.fromEntries(days.map(day=>{const key=person.id+":"+day,event=latest.get(key),ev=evidence.get(key),code=employeeStatus(person,day,event,ev,today),employment=employmentAt(person,day),source=code==="AT"?"employment":event?.code!=null&&code===event.code?"manual":code==="D"?"automatic":"none";if(code&&day<=today)totals[code]+=code==="PD"?0.5:1;if(ev){incoming+=ev.incoming.size;outgoing+=ev.outgoing.size;done+=ev.done.size;}return [day,{code,source,note:code==="K"&&source==="manual"?event.note??"":"",eventId:event?.id??null,employment,complete:ev?.complete.size??0,outstanding:ev?.outstanding.size??0,partial:ev?.partial.size??0,done:ev?.done.size??0,incoming:ev?.incoming.size??0,outgoing:ev?.outgoing.size??0,editable:employment==="employed"||employment==="unknown"||!!event}];}));return {person,cells,totals,workedDays:workedDays(totals),incoming,outgoing,done};});
 const totals=Object.fromEntries(Object.keys(ATTENDANCE_CODES).map(k=>[k,rows.reduce((n,r)=>n+r.totals[k],0)]));return {month,today,days,weeks:monthWeeks(days),rows,totals,workedDays:workedDays(totals),incoming:rows.reduce((n,r)=>n+r.incoming,0),outgoing:rows.reduce((n,r)=>n+r.outgoing,0),done:rows.reduce((n,r)=>n+r.done,0)};
}
export function positionLabel(p){return p.position==="valytojas_kiemsargis"?"Kiemsargis + valytojas":p.positionTitle||({valytojas:"Valytojas (-a)",kiemsargis:"Kiemsargis (-ė)",vadybininkas:"Vadybininkas (-ė)",kita:"Kitos pareigos"}[p.position])||(p.role==="vadybininkas"?"Vadybininkas (-ė)":"Darbuotojas (-a)");}
export function attendanceTooltip(c){return [c.code?ATTENDANCE_CODES[c.code]:"Nepažymėta",c.code==="K"&&c.note?"Paaiškinimas: "+c.note:"",c.source==="manual"?"Rankinis · prioritetinis":c.source==="automatic"?"Automatinis · visi galiojantys darbai atlikti":c.source==="employment"?"Pagal darbo laikotarpį":"Automatinis režimas",c.outstanding?"Neatlikti darbai: "+c.outstanding:"",c.partial?"Dalinai atlikti darbai: "+c.partial:"",c.done?"Atlikti darbai: "+c.done:"",c.incoming?"Perimti darbai: "+c.incoming:"",c.outgoing?"Perleisti darbai: "+c.outgoing:""].filter(Boolean).join(" · ");}
export function attendanceNotes(report){return report.rows.flatMap(r=>report.days.filter(d=>r.cells[d].code==="K"&&r.cells[d].note).map(d=>[r.person.name,d,r.cells[d].note]));}
export function attendanceMatrix(report){return [["Švari Aplinka – Darbuotojų tabelis",report.month],["Darbuotojas","Pareigos","Telefonas",...report.days.map(d=>d.slice(-2)),...Object.keys(ATTENDANCE_CODES),"Dirbta iš viso","Perimti","Perleisti","Atlikti darbai"],...report.rows.map(r=>[r.person.name,positionLabel(r.person),r.person.phone??"",...report.days.map(d=>{const c=r.cells[d];return [c.code+(c.source==="automatic"?"*":""),c.incoming?"←"+c.incoming:"",c.outgoing?"→"+c.outgoing:"",c.done?"✓"+c.done:""].filter(Boolean).join(" ");}),...Object.keys(ATTENDANCE_CODES).map(k=>r.totals[k]),r.workedDays,r.incoming,r.outgoing,r.done]),["Legenda",...Object.entries(ATTENDANCE_CODES).map(([k,v])=>k+" – "+v)],["Dienų sumos iki",report.today,"D* – automatinis D; rankinis statusas turi pirmenybę; PD = 0,5 dienos. Dirbta iš viso = D + PD (dienomis). M ir K apskaitomi atskirai."],...(attendanceNotes(report).length?[["K – Kita: paaiškinimai"],["Darbuotojas","Data","Paaiškinimas"],...attendanceNotes(report)]:[])];}
export {dayIsOff};
