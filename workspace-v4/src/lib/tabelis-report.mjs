import {positionSupports,quantityDiagnostics,significantHistory} from "./tabelis-presentation.mjs";
import {workDay,activeMisses,nextWorkDay} from "./job-day-outcomes.mjs";
import {cleaningType,quantityOf,currentStairPlan} from "./tabelis-snapshot.mjs";
import {cadenceDates} from "./recurrence-cadence.mjs";
import {validEntranceSelection} from "./job-entrances.mjs";
import {validViewStart} from "./tabelis-view-period.mjs";
import {latestManualWork,manualWorkKey} from "./tabelis-manual.mjs";
export const TABELIS_COLORS=Object.freeze({done:"#d0efde",missed:"#fbe4e9",pending:"#e9eeeb",cancelled:"#e5e7eb",week:"#fff1b7",holiday:"#faeeee",month:"#e1f1e7"});
export const TABELIS_TEXT=Object.freeze({done:"#155b3c",missed:"#a73b50",pending:"#34483d",cancelled:"#485753",week:"#66510a",holiday:"#855c5c",month:"#155b3c"});
export function monthDays(month){
 if(typeof month!=="string"||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month))throw Error("TABELIS_MONTH_INVALID");
 const [y,m]=month.split("-").map(Number),n=new Date(Date.UTC(y,m,0)).getUTCDate();
 return Array.from({length:n},(_,i)=>month+"-"+String(i+1).padStart(2,"0"));
}
export function monthWeeks(days){const result=[];for(const day of days){if(!result.length||new Date(day+"T00:00:00Z").getUTCDay()===1)result.push([]);result.at(-1).push(day);}return result;}
function easter(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),v=h+l-7*m+114;return new Date(Date.UTC(y,Math.floor(v/31)-1,v%31+1)).toISOString().slice(0,10);}
export function dayIsOff(day){const d=new Date(day+"T00:00:00Z"),w=d.getUTCDay(),m=day.slice(5),e=easter(d.getUTCFullYear());return w===0||w===6||["01-01","02-16","03-11","05-01","06-24","07-06","08-15","11-01","11-02","12-24","12-25","12-26"].includes(m)||day===nextWorkDay(e);}
const known=n=>Number.isSafeInteger(n)&&n>0;
const unit=(fact,service)=>service==="laiptine"?fact?.stairs:fact?.territory;
const serviceOf=(t,s)=>t===s||t==="abu";
const byName=(a,b)=>a.localeCompare(b,"lt");
export function makeTabelis(source,month,today,service,filters={}){
 const legacy=filters.reportVersion===1,modern=filters.reportVersion===undefined||filters.reportVersion>=3,positionFilter=filters.positionFilter===true,separateCancelled=(filters.reportVersion??5)>=4,creditEarly=(filters.reportVersion??5)>=5;
 const fullDays=monthDays(month),viewStart=validViewStart(fullDays,filters.fromDay,today),days=viewStart?fullDays.filter(d=>d>=viewStart):fullDays,from=days[0],to=days.at(-1),inMonth=d=>typeof d==="string"&&d>=from&&d<=to;
 if(!["laiptine","teritorija"].includes(service)||!Array.isArray(source?.jobs)||!Array.isArray(source?.people)||!Array.isArray(source?.addresses)||!Array.isArray(source?.schedules))throw Error("TABELIS_SOURCE_INVALID");
 const people=new Map(source.people.map(p=>[p.id,p])),addresses=new Map(source.addresses.map(a=>[a.id,a])),allPeople=new Map(),allAddresses=new Map(),rowMap=new Map(),planKeys=new Set(),occupied=new Map();
 const visitKey=(a,d,p,time)=>JSON.stringify(positionFilter?[a,d,service,p??null,time??null]:[a,d,service]);
 const occupy=(key,numbers)=>{const before=occupied.get(key)??[];occupied.set(key,[...before,numbers]);};
 const overlap=(key,numbers)=>occupied.has(key)&&(!positionFilter||service!=="laiptine"||occupied.get(key).some(x=>!x?.length||!numbers?.length||x.some(n=>numbers.includes(n))));
 const personKey=(id,name)=>id||("unresolved:"+(name||"Nepriskirta"));
 const personInfo=(id,name)=>({id:personKey(id,name),name:people.get(id)?.name||name||"Nepriskirta",archived:id?(!people.has(id)||people.get(id).status==="nebedirba"||!!people.get(id).deletedAt):false,unresolved:!id,temporary:!!people.get(id)?.temporaryWorker});
 for(const p of people.values())if(p.role==="darbuotojas"&&!p.deletedAt&&["aktyvus","atostogos"].includes(p.status)&&(!positionFilter||positionSupports(p,service)))allPeople.set(p.id,personInfo(p.id,p.name));
 function rowFor(id,name,addressId,addressName){
  const p=personInfo(id,name),a=addresses.get(addressId),label=addressName||a?.name||"Nežinomas adresas";
  allPeople.set(p.id,p);allAddresses.set(addressId,label);
  if(filters.person&&p.id!==filters.person||filters.address&&addressId!==filters.address)return null;
  const key=JSON.stringify([p.id,addressId]);if(!rowMap.has(key))rowMap.set(key,{key,person:p,addressId,address:label,cells:{},done:0,planned:0,unknown:0});
  return rowMap.get(key);
 }
 const entries=[],warnings=new Set(),historyRows=[],issues=[],earlyActualCells=new Set();
 if(viewStart)warnings.add("Dalinė laikotarpio peržiūra nuo "+viewStart+". Tai nėra patvirtinta pilno mėnesio apskaita; visi ankstesni duomenys išsaugoti.");
 function add(j,day,status,fact,person,qty,extra={}){
  if(creditEarly&&status==="done"&&extra.early&&j.completedAt)earlyActualCells.add(manualWorkKey({personId:personKey(person.id,person.name),addressId:j.addressId,day:workDay(j.completedAt),service}));
  if(!inMonth(day))return;
  const row=rowFor(person.id,person.name,j.addressId,fact?.addressName||addresses.get(j.addressId)?.name||j.addressName);
  if(!row)return;
  if(positionFilter&&people.get(person.id)?.position&&!positionSupports(people.get(person.id),service)&&!row.person.archived&&!row.person.temporary&&!issues.some(x=>x.kind==="position"&&x.id===j.id&&x.personId===person.id)){issues.push({kind:"position",id:j.id,personId:person.id,personName:row.person.name,address:row.address,day,projected:!!extra.projected,message:"Darbo tipas neatitinka dabartinių pareigų; apskaita išsaugota."});}
  const amount=known(qty)?qty:null;
  const event={id:j.id,day,status,qty:amount,personId:row.person.id,personName:row.person.name,addressId:j.addressId,address:row.address,originalDate:j.date,actualDate:j.completedAt?workDay(j.completedAt):null,revision:j.updatedAt??null,...extra};
  (row.cells[day]??=[]).push(event);entries.push(event);
  if(status==="done"&&amount!==null)row.done+=amount;
  if(extra.planned&&known(extra.planQty))row.planned+=extra.planQty;
  if(amount===null&&["done","missed","pending","covered","transferred"].includes(status)){row.unknown++;warnings.add("Nežinomas istorinis laiptinių kiekis");}
  if(row.person.unresolved)warnings.add("Yra darbų be patikimai susieto darbuotojo ID");
  if(extra.projected)warnings.add("Dalis būsimų darbų prognozuojama pagal aktyvius grafikus");
 }
 for(const j of source.jobs){
  if(!cleaningType(j.type)||!serviceOf(j.type,service)||typeof j.date!=="string")continue;
  if(j.scheduleId)planKeys.add(JSON.stringify([j.scheduleId,j.occurrenceDate??j.date,service]));
  if(!j.deletedAt&&!j.archivedAt)occupy(visitKey(j.addressId,j.date,j.assignedPersonId??j.retainedPersonId,j.startTime),j.entranceNumbers);
  const currentPlan=currentStairPlan(j,addresses.get(j.addressId),today),plan=currentPlan?.version===1?currentPlan:null,completion=j.tabelisCompletion?.version===1?j.tabelisCompletion:null;
  const history=j.history??[],misses=activeMisses(j);
  const completed=j.status==="atlikta"&&j.completedAt?workDay(j.completedAt):null;
  const completionEvent=history.filter(h=>h.workAction==="completed").at(-1);
  const transfer=history.find(h=>h.workAction==="transfer"),firstMiss=misses.find(h=>h.workDay===j.date);
  const original={id:plan?plan.personId:transfer?.fromPersonId??firstMiss?.personId??j.assignedPersonId??j.retainedPersonId??null,name:plan?.personName||transfer?.fromPersonName||firstMiss?.personName||j.worker||""};
  const actual={id:completion?completion.personId:completionEvent?.personId??j.assignedPersonId??j.retainedPersonId??null,name:completion?.personName||completionEvent?.personName||j.worker||""};
  if(!legacy&&transfer){original.id=transfer.fromPersonId??plan?.personId??null;original.name=transfer.fromPersonName||original.name;}
  if(!legacy&&!completed){actual.id=j.assignedPersonId??j.retainedPersonId??null;actual.name=j.worker||"";}
  if(!legacy)for(const [target,identity] of [["plan",original],["completion",actual]]){const linked=history.filter(h=>h.workAction==="tabelisLinked"&&h.target===target).at(-1);if(linked&&!identity.id&&(target==="plan"||completed)){identity.id=linked.personId;identity.name=linked.personName;}}
  const cancelled=separateCancelled?!!j.archivedAt&&history.some(h=>h.workAction==="cancelled"&&h.at===j.archivedAt):history.some(h=>h.workAction==="cancelled"),retained=!!j.removed;
  const archived=!!(j.archivedAt||j.deletedAt);
  const removedAt=j.archivedAt||j.deletedAt;
  const archivedBefore=archived&&!completed&&!misses.length&&!cancelled&&removedAt&&workDay(removedAt)<=j.date;
  if(modern)for(const h of history){const action=h.workAction??h.auditAction;if(!action||!h.at||!Number.isFinite(Date.parse(h.at))||positionFilter&&!significantHistory(action,h.at))continue;const d=h.workDay??workDay(h.at);if(!inMonth(d)&&!inMonth(j.date)&&!inMonth(completed))continue;const identity=action==="created"?original:actual,p=personInfo(h.personId??identity.id,h.personName||identity.name),a=plan?.addressName||addresses.get(j.addressId)?.name||"Nežinomas adresas";allPeople.set(p.id,p);allAddresses.set(j.addressId,a);if(h.fromPersonId){const f=personInfo(h.fromPersonId,h.fromPersonName);allPeople.set(f.id,f);}historyRows.push({id:j.id,at:h.at,day:d,action,personId:p.id,personName:p.name,fromPersonId:h.fromPersonId??null,fromPersonName:h.fromPersonName||"",address:a,addressId:j.addressId,actorId:h.actorId??null,actorName:h.actorName??null,previousStatus:h.previousStatus??null,newStatus:h.newStatus??null,quantity:service==="laiptine"?(h.quantity??h.tabelis?.stairs??null):null,type:j.type});}
  // Removing a future or same-day unworked assignment removes its plan; later removal cannot erase a missed historical obligation.
  if(archivedBefore)continue;
  let planQty=service==="teritorija"?1:unit(plan,service);
  // Only an open future plan can use the current address quantity, explicitly as a projection.
  const projectedPlan=!plan&&j.status==="laukia"&&j.date>=today&&!archived;
  if(projectedPlan)planQty=quantityOf(addresses.get(j.addressId),service,validEntranceSelection(j.entranceNumbers)?j.entranceNumbers:undefined);
  const actualQty=service==="teritorija"?modern&&completion?.partialTerritory===true?0:1:unit(completion,service);
  const samePerson=personKey(original.id,original.name)===personKey(actual.id,actual.name);
  const early=!!completed&&completed<j.date,creditedDay=creditEarly&&early?j.date:completed;
  const completedOnPlan=creditedDay===j.date;
  const partial=modern&&!!completed&&(service==="laiptine"?completion?.partialEntrances===true:completion?.partialTerritory===true)&&known(planQty)&&Number.isSafeInteger(actualQty)&&actualQty>=0&&actualQty<planQty;
  const remaining=partial?planQty-actualQty:0;
  const substituted=!legacy&&!samePerson&&!!original.id&&!!actual.id;
  const originName=original.name||people.get(original.id)?.name||"",actualName=actual.name||people.get(actual.id)?.name||"";
  if(!legacy&&!modern)for(const h of history){if(!h.workAction||!h.at||!Number.isFinite(Date.parse(h.at)))continue;const d=h.workDay??workDay(h.at);if(!inMonth(d)&&!inMonth(j.date)&&!inMonth(completed))continue;historyRows.push({id:j.id,at:h.at,day:d,action:h.workAction,personId:h.personId??actual.id,personName:h.personName||actualName,fromPersonId:h.fromPersonId??null,fromPersonName:h.fromPersonName||"",address:plan?.addressName||addresses.get(j.addressId)?.name||"",addressId:j.addressId});}
  if(partial&&completed<=j.date)add(j,j.date,"missed",plan,original,remaining,{planned:true,planQty:remaining,partial:true});
  const creditedPlan=partial&&completed<=j.date?actualQty:planQty;
  if(completedOnPlan&&samePerson){
   if(!(partial&&actualQty===0))add(j,j.date,"done",completion||plan,actual,actualQty,{planned:true,planQty:known(creditedPlan)?creditedPlan:null,legacy:!completion,...(creditEarly?{plannedQuantity:known(planQty)?planQty:null,...(early?{early:true}:{})}:{}),verifyPlan:service==="laiptine"&&!known(planQty)&&j.date<=today,verifyCompletion:service==="laiptine"&&!known(actualQty),linkTarget:!actual.id?"completion":null});
  }else{
   const status=completed&&completed<=j.date?"covered":separateCancelled&&cancelled?"cancelled":j.date<today||misses.some(h=>h.workDay===j.date)||cancelled?"missed":substituted&&!completed?"transferred":"pending";
   if(!(partial&&creditedPlan===0))add(j,j.date,status,plan,original,creditedPlan,{planned:true,planQty:known(creditedPlan)?creditedPlan:null,legacy:!plan&&!projectedPlan,projected:projectedPlan,verifyPlan:service==="laiptine"&&!known(planQty)&&j.date<=today,early:!!completed&&completed<j.date,substitute:substituted?actualName:null,linkTarget:!original.id?"plan":null});
   if(!legacy&&!samePerson&&!completed&&!archived&&!cancelled)add(j,j.date<today?today:j.date,"pending",plan,actual,planQty,{planned:false,substitution:substituted,substituteFor:substituted?originName:null,linkTarget:!actual.id?"assignment":null,carryover:j.date<today});
   if(completed&&!(partial&&actualQty===0))add(j,creditedDay,"done",completion||plan,actual,actualQty,{planned:false,legacy:!completion,...(creditEarly?{plannedQuantity:known(planQty)?planQty:null,...(early?{early:true}:{})}:{}),substitution:!samePerson,substituteFor:substituted?originName:null,linkTarget:!actual.id?"completion":null,verifyCompletion:service==="laiptine"&&!known(actualQty)});
  }
  // An occurrence contributes one original planned quantity; later missed days are evidence, not extra planned work.
  for(const h of misses)if(h.workDay!==j.date&&h.workDay!==completed)add(j,h.workDay,"missed",plan,{id:h.personId??original.id,name:h.personName||original.name},planQty,{planned:false,carryover:true});
  if(separateCancelled&&cancelled&&misses.some(h=>h.workDay===j.date))add(j,j.date,"missed",plan,original,planQty,{planned:false,carryover:true});
  if(j.status==="atlikta"&&!completed&&inMonth(j.date)){warnings.add("Yra atliktų darbų be faktinės atlikimo datos");if(!filters.person||filters.person===personKey(actual.id,actual.name))if(!filters.address||filters.address===j.addressId)issues.push({kind:"date",id:j.id,personName:actual.name||"Nepriskirta",address:plan?.addressName||addresses.get(j.addressId)?.name||"Nežinomas adresas",day:j.date,message:"Nėra faktinės atlikimo datos."});}
  if(retained&&inMonth(j.date)&&!original.id){warnings.add("Anksčiau pašalinto objekto priskyrimas neišlikęs");if(!filters.person||filters.person===personKey(original.id,original.name))if(!filters.address||filters.address===j.addressId)issues.push({kind:"retained",id:j.id,personName:original.name||"Nepriskirta",address:plan?.addressName||addresses.get(j.addressId)?.name||"Nežinomas adresas",day:j.date,message:"Pašalinto objekto priskyrimas neišlikęs."});}
 }
 // Only forecast not-yet-materialized future occurrences; never invent past work.
 for(const r of source.schedules){
  if(!r.active||!r.serviceTypes?.includes(service))continue;
  const a=addresses.get(r.addressId),p=people.get(r.personId);
  if(!a||a.archivedAt||a.deletedAt||["sustabdytas","nebeaptarnaujamas"].includes(a.status)||!p||p.status!=="aktyvus")continue;
  const start=from>today?from:today;if(start>to)continue;
  let dates=[];
  try{dates=r.recurrence==="once"?(r.singleDate>=start&&r.singleDate<=to?[r.singleDate]:[]):cadenceDates(r.recurrence==="monthly"?{kind:"monthly",anchorDate:r.startDate,monthDay:Number(r.startDate.slice(-2))}:{kind:r.recurrence,anchorDate:r.startDate,weekdays:service==="laiptine"?r.stairDays:r.yardDays},start,to);}catch{warnings.add("Nepavyko apskaičiuoti vieno grafiko");if((!filters.person||filters.person===p.id)&&(!filters.address||filters.address===a.id))issues.push({kind:"schedule",id:r.id,personName:p.name,address:a.name,day:r.startDate,projected:true,message:"Nepavyko apskaičiuoti grafiko."});continue;}
  for(const date of dates){
   if(a.serviceEndedAt&&date>a.serviceEndedAt||planKeys.has(JSON.stringify([r.id,date,service]))||overlap(visitKey(r.addressId,date,r.personId,r.startTime),r.stairEntranceNumbers))continue;
   occupy(visitKey(r.addressId,date,r.personId,r.startTime),r.stairEntranceNumbers);
   const selected=modern&&service==="laiptine"?r.stairEntranceNumbers:null;
   if(selected!=null&&(!validEntranceSelection(selected)||selected.some(n=>Array.isArray(a.entranceNumbers)?!a.entranceNumbers.includes(n):!known(a.entrances)||n>a.entrances))){warnings.add("Grafiko laiptinės nebeatitinka objekto. Reikia peržiūrėti priskyrimą.");if((!filters.person||filters.person===p.id)&&(!filters.address||filters.address===a.id)&&!issues.some(x=>x.kind==="schedule"&&x.id===r.id))issues.push({kind:"schedule",id:r.id,personName:p.name,address:a.name,day:date,projected:true,message:"Grafiko laiptinės nebeatitinka objekto."});continue;}
   const qty=quantityOf(a,service,selected??undefined);
   add({id:"forecast:"+r.id+":"+date+":"+service,date,addressId:r.addressId},""+date,"pending",null,{id:p.id,name:p.name},qty,{planned:true,planQty:qty,projected:true});
  }
 }
 // Manual historical accounting is separate from real jobs. An actual completion always wins for the exact cell.
 const actualCells=new Set([...earlyActualCells,...entries.filter(e=>e.status==="done").map(e=>manualWorkKey({...e,service}))]);
 for(const e of latestManualWork(source.manualWork).values()){
  if(e.service!==service||!inMonth(e.day)||e.day>=today||!known(e.quantity)||e.quantity>10000)continue;
  if(actualCells.has(manualWorkKey(e))){warnings.add("Rankinis kiekis neįskaičiuotas, nes yra automatinis atlikimo įrašas.");continue;}
  // Reconcile known missed plan quantities in this exact cell, without changing job status/history.
  let credited=0;const row=rowMap.get(JSON.stringify([e.personId,e.addressId]));
  if(row)for(const missed of [...(row.cells[e.day]??[])].filter(x=>x.status==="missed"&&x.planned&&known(x.planQty)&&!x.partial)){
   const take=Math.min(e.quantity-credited,missed.planQty);if(take<=0)break;
   credited+=take;row.planned-=take;missed.planQty-=take;if(known(missed.qty))missed.qty=Math.max(0,missed.qty-take);
   if(missed.planQty===0){row.cells[e.day]=row.cells[e.day].filter(x=>x!==missed);const i=entries.indexOf(missed);if(i>=0)entries.splice(i,1);}
  }
  add({id:e.id,addressId:e.addressId,date:e.day},e.day,"done",{addressName:e.addressName},{id:e.personId,name:e.personName},e.quantity,{manual:true,reason:e.reason,actualDate:e.day,planned:credited>0,planQty:credited||null});
 }
 // Include assigned addresses without work in the chosen month for active staff, but not fabricated work.
 if(to>=today)for(const a of addresses.values())if(!a.archivedAt&&!a.deletedAt&&serviceOf(a.type,service))for(const id of a.assignedPersonIds??[]){const p=people.get(id);if(p?.status==="aktyvus"&&(!positionFilter||positionSupports(p,service))&&(!positionFilter||a.type!=="abu"||["valytojas","kiemsargis"].includes(p.position)&&positionSupports(p,service)||source.schedules.some(r=>r.active&&r.addressId===a.id&&r.personId===id&&r.serviceTypes?.includes(service))||source.jobs.some(j=>!j.deletedAt&&!j.archivedAt&&j.addressId===a.id&&j.assignedPersonId===id&&serviceOf(j.type,service))))rowFor(id,p.name,a.id,a.name);}
 const rows=[...rowMap.values()].sort((a,b)=>byName(a.person.name,b.person.name)||byName(a.address,b.address));
 const stats={planned:0,done:0,missed:0,pending:0,fulfilled:0,unknown:0,days:0,...(separateCancelled?{cancelled:0}:{})};
 const worked=new Set(),dayTotals=Object.fromEntries(days.map(d=>[d,0]));
 for(const e of entries){
  if(e.planned){if(known(e.planQty)){stats.planned+=e.planQty;if(e.status==="done"||e.status==="covered")stats.fulfilled+=e.planQty;}else stats.unknown++;}
  if(e.status==="done"){if(known(e.qty)){stats.done+=e.qty;dayTotals[e.day]+=e.qty;}else stats.unknown++;worked.add(e.personId+"|"+e.day);}
  if(e.planned&&e.status==="missed")stats.missed+=e.planQty??0;
  if(separateCancelled&&e.planned&&e.status==="cancelled")stats.cancelled+=e.planQty??0;
  if(e.planned&&["pending","transferred"].includes(e.status))stats.pending+=e.planQty??0;
 }
 const unlinked=[...new Map(entries.filter(e=>e.personId.startsWith("unresolved:")&&!e.id.startsWith("forecast:")&&(!e.carryover||e.linkTarget)).map(e=>[e.id+":"+ (e.linkTarget||"plan"),{...e,linkTarget:e.linkTarget||"plan"}])).values()];stats.unlinked=new Set(unlinked.map(e=>e.id)).size;
 stats.days=worked.size;const eligiblePlan=stats.planned-(stats.cancelled??0);stats.percent=eligiblePlan>0&&stats.unknown===0?Math.round(stats.fulfilled*100/eligiblePlan):null;
 const options=[...allPeople.values()].sort((a,b)=>Number(a.archived)-Number(b.archived)||byName(a.name,b.name));
 return {month,service,days,weeks:monthWeeks(days),rows,entries,stats,issues,diagnostics:quantityDiagnostics(entries),dayTotals,unlinked,history:historyRows.filter(h=>(!viewStart||inMonth(h.day))&&(!filters.person||h.personId===filters.person||h.fromPersonId===filters.person)&&(!filters.address||h.addressId===filters.address)).sort((a,b)=>b.at.localeCompare(a.at)),people:options,addresses:[...allAddresses].map(([id,name])=>({id,name})).sort((a,b)=>byName(a.name,b.name)),warnings:[...warnings]};
}
export function cellSummary(events=[]){const done=events.filter(e=>e.status==="done"),missed=events.filter(e=>e.status==="missed"),pending=events.filter(e=>e.status==="pending"),cancelled=events.filter(e=>e.status==="cancelled"),covered=events.filter(e=>e.status==="covered"),transferred=events.filter(e=>e.status==="transferred");const sum=a=>a.some(e=>e.qty===null)?"?":String(a.reduce((n,e)=>n+e.qty,0));const note=(a,k,prefix)=>[...new Set(a.map(e=>e[k]).filter(Boolean))].map(n=>prefix+n.split(" ")[0]).join(", ");return {parts:[...[[done,"done"],[missed,"missed"],[pending,"pending"],[cancelled,"cancelled"]].filter(([a])=>a.length).map(([a,status])=>{const label=[note(a,"substituteFor","Už: ")||note(a,"substitute","Pav. ")||(a.some(e=>e.manual)?"Rank.":""),status==="done"&&a.some(e=>e.early)?"Anks.":""].filter(Boolean).join(" · ");return {status,text:sum(a),...(label?{note:label}:{})}}),...(covered.length?[{status:covered.some(e=>e.substitute)?"pending":"done",text:covered.some(e=>e.early)?"Anks.":"Pav.",...(note(covered,"substitute","")?{note:note(covered,"substitute","")}:{})}]:[]),...(transferred.length?[{status:"pending",text:"Perl.",note:note(transferred,"substitute","")}]:[])],count:events.length};}
export function summaryRows(rows,days,weeks){
 const events=rows.flatMap(r=>Object.values(r.cells).flat()),defs=[["planned","Suplanuota","pending",e=>e.planned?e.planQty:0],["done","Atlikta","done",e=>e.status==="done"?e.qty:0],["missed","Neatlikta","missed",e=>e.planned&&e.status==="missed"?e.planQty:0],...(events.some(e=>e.status==="cancelled")?[["cancelled","Atšaukta","cancelled",e=>e.planned&&e.status==="cancelled"?e.planQty:0]]:[])];
 return defs.flatMap(([key,label,color,amount])=>{const daily=Object.fromEntries(days.map(d=>[d,0]));for(const e of events)if(Object.hasOwn(daily,e.day))daily[e.day]+=amount(e)??0;const total=Object.values(daily).reduce((a,b)=>a+b,0);return [{key,label:"Dienos suma · "+label.toLowerCase(),color,values:days.map(d=>daily[d]),total},{key:key+"Week",label:"Savaitės suma · "+label.toLowerCase(),color:"week",values:days.map(d=>{const w=weeks.find(w=>w.at(-1)===d);return w?w.reduce((n,x)=>n+daily[x],0):""}),total}];});
}
