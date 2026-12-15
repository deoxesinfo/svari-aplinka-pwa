import {serviceRules,assignmentRefs,serviceDrafts} from "../src/lib/service-assignment.mjs";
import {sameVisitOverlap} from "../src/lib/schedule-conversion.mjs";
import {validateScheduleDraft,planOccurrences,plusDay} from "./schedule-contract.mjs";
import {pendingSafe,freshStart} from "./schedule-change-contract.mjs";
import {ruleDates} from "../src/lib/employee-schedule-view.mjs";
const fail=c=>{throw Error(c)};
const validId=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const stamp=x=>typeof x==="string"&&x.length<=32&&Number.isFinite(Date.parse(x));
export function groupCommand(c){
 if(c?.action!=="change"||c.scope!=="assignment"||c.confirmed!==true||!["edit","transfer","remove"].includes(c.operation)||!["laiptine","teritorija"].includes(c.service)||!validId(c.id)||!stamp(c.expectedUpdatedAt)||!Array.isArray(c.groupRules)||!c.groupRules.length||c.groupRules.length>28||c.groupRules.some(r=>!r||Object.keys(r).sort().join(",")!=="id,revision"||!validId(r.id)||!stamp(r.revision))||new Set(c.groupRules.map(r=>r.id)).size!==c.groupRules.length||!c.groupRules.some(r=>r.id===c.id&&r.revision===c.expectedUpdatedAt))fail("SCHEDULE_COMMAND_INVALID");
 const keys=["action","scope","operation","confirmed","service","id","expectedUpdatedAt","groupRules",...(c.operation==="edit"?["data"]:c.operation==="transfer"?["person_id"]:[])];
 if(Object.keys(c).sort().join(",")!==keys.sort().join(",")||c.operation==="edit"&&!c.data||c.operation==="transfer"&&!validId(c.person_id))fail("SCHEDULE_COMMAND_INVALID");
 return c;
}
export function planServiceAssignment({command,rule,address,source,target,others,rows,today,now,id}){
 const c=groupCommand(command),cutoff=plusDay(today,1);
 if(!rule?.active||rule.updated_at!==c.expectedUpdatedAt||!address||address.archivedAt||address.deletedAt||["sustabdytas","nebeaptarnaujamas"].includes(address.status)||source?.id!==rule.person_id||source.role!=="darbuotojas"||source.status!=="aktyvus")fail("SCHEDULE_CONFLICT");
 const selected=serviceRules(others,rule.address_id,rule.person_id,c.service,today),refs=assignmentRefs(selected);
 if(JSON.stringify(refs)!==JSON.stringify([...c.groupRules].sort((a,b)=>a.id.localeCompare(b.id))))fail("SCHEDULE_GROUP_CHANGED");
 if(!Array.isArray(rows)||rows.length>500||selected.length>28)fail("SCHEDULE_GROUP_LIMIT");
 if(rows.some(r=>!selected.some(s=>s.id===r.schedule_id)||r.service!==c.service||r.work_date<cutoff))fail("SCHEDULE_CONFLICT");
 if(c.operation==="transfer"&&(!target||target.id!==c.person_id||target.id===source.id||target.role!=="darbuotojas"||target.status!=="aktyvus"))fail("SCHEDULE_WORKER_UNAVAILABLE");
 const ids=new Set(selected.map(r=>r.id)),person=c.operation==="transfer"?target:source,keep=selected.filter(r=>r.service_types.length===2);
 const specs=c.operation==="remove"?[]:c.operation==="edit"?[{draft:c.data,ids:[...ids]}]:serviceDrafts(selected,c.service,cutoff).filter(g=>g.draft.recurrence!=="once"||g.draft.single_date>=cutoff);
 if(specs.length>8)fail("SCHEDULE_GROUP_LIMIT");
 const untouched=others.filter(r=>!ids.has(r.id));
 const safe=rows.filter(j=>pendingSafe(j,true)&&j.person_id===source.id&&j.manager_user_id==null);
 const protectedRows=rows.filter(j=>!safe.includes(j));
 const state={addresses:[address],people:[person]},used=new Set(),replacement=[];
 for(const spec of specs){
  const raw={...spec.draft,person_id:person.id};
  if(spec.draft.address_id!==address.id||spec.draft.person_id!==source.id||raw.service_types?.length!==1||raw.service_types[0]!==c.service)fail("SCHEDULE_COMMAND_INVALID");
  const draft=freshStart(validateScheduleDraft(raw,state,today),cutoff),r={...draft,id:id(),active:true,created_at:now,updated_at:now};
  if([...untouched,...replacement.map(x=>x.rule)].some(x=>sameVisitOverlap(r,x,cutoff)))fail("SCHEDULE_GROUP_OVERLAP");
  // Move only an existing future occurrence link, not job data, to suppress regeneration of protected work/tombstones.
  const moves=[],covered=new Set();
  for(const j of protectedRows.filter(x=>spec.ids.includes(x.schedule_id)).sort((a,b)=>a.id.localeCompare(b.id))){
   if(used.has(j.id)||covered.has(j.work_date)||!ruleDates(r,c.service,j.work_date,j.work_date).length)continue;
   covered.add(j.work_date);used.add(j.id);moves.push(j);
  }
  const occurrences=planOccurrences(r,state,[],cutoff,27).filter(o=>!covered.has(o.work_date)).map(o=>({...o,id:id()}));
  replacement.push({rule:r,occurrences,moves,assignmentId:id(),auditId:id()});
 }
 return {c,rule,address,source,target,person,others,selected,keep,rows,safe,protectedRows,replacement,cutoff,now};
}
