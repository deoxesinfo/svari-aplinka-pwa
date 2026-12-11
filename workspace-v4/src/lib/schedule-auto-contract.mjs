import {planOccurrences} from "../../server/schedule-contract.mjs";
// The same pure planner as the server. No local writes and no inferred occurrence from a job date.
export function fillDependencyKey(command,data){
 const r=data?.schedules?.find(s=>s.id===command.id),a=data?.addresses?.find(x=>x.id===r?.address_id),p=data?.people?.find(x=>x.id===r?.person_id);
 return JSON.stringify([command.id,command.expectedUpdatedAt,a?.updatedAt??null,p?.updatedAt??null]);
}
export function scheduleFillKey(today,commands,data){return JSON.stringify([today,commands.map(c=>fillDependencyKey(c,data)).sort()]);}
export function missingAutomaticFills(commands,data,today){
 if(!Array.isArray(data?.jobs)||!Array.isArray(data?.schedules)||!Array.isArray(data?.addresses)||!Array.isArray(data?.people))return commands;
 const rules=new Map(data.schedules.map(r=>[r.id,r])),occurrences=new Map();
 for(const j of data.jobs){
  if(typeof j.scheduleId!=="string"||!["laiptine","teritorija"].includes(j.scheduleService)||typeof j.occurrenceDate!=="string")continue;
  const list=occurrences.get(j.scheduleId)??[];list.push({schedule_id:j.scheduleId,work_date:j.occurrenceDate,service:j.scheduleService});occurrences.set(j.scheduleId,list);
 }
 return commands.filter(c=>{
  const rule=rules.get(c.id);
  if(!rule||rule.updated_at!==c.expectedUpdatedAt)return true;
  // Do not bypass the server's GPS pin validation, even with full occurrence coverage.
  // An invalid pin must continue to surface the existing server error; no new local authority.
  const address=data.addresses.find(a=>a.id===rule.address_id);
  if(!address||address.gpsProtectionEnabled===true)return true;
  try{
   // A valid nonempty plan is required for skip. Empty/invalid plans still reach server checks.
   const expected=planOccurrences(rule,data,[],today);
   if(!expected.length)return true;
   return planOccurrences(rule,data,occurrences.get(rule.id)??[],today).length!==0;
  }catch{return true;}
 });
}
export async function runAllFill(commands,send,signal,runFill,shouldPause=()=>false){let processed=0,generated=0;while(processed<commands.length){if(signal.aborted)throw Error("FILL_INTERRUPTED");if(shouldPause())break;const r=await runFill(commands.slice(processed),send,signal,20,shouldPause);if(!Number.isSafeInteger(r.processed)||r.processed<0||r.processed>20||r.processed===0&&!shouldPause())throw Error("FILL_UNCONFIRMED");processed+=r.processed;generated+=r.generated;if(r.processed===0||shouldPause())break;}return {processed,generated,remaining:commands.length-processed};}
