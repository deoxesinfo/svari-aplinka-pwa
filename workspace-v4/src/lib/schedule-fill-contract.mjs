export function fillPlan(schedules,addresses,people,today){
 if(!Array.isArray(schedules)||!Array.isArray(addresses)||!Array.isArray(people)||typeof today!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(today))throw Error("FILL_STATE_INVALID");
 const addr=new Map(addresses.map(a=>[a.id,a])),workers=new Map(people.map(p=>[p.id,p]));
 return schedules.filter(r=>{
  if(r.active!==true)return false;
  const a=addr.get(r.address_id),p=workers.get(r.person_id);
  if(!a||a.archivedAt||a.deletedAt||["sustabdytas","nebeaptarnaujamas"].includes(a.status)||a.serviceEndedAt&&a.serviceEndedAt<today||p?.role!=="darbuotojas"||p.status!=="aktyvus")return false;
  return ["weekly","biweekly","monthly"].includes(r.recurrence)||r.recurrence==="once"&&r.single_date>=today;
 }).map(r=>({action:"fill",id:r.id,expectedUpdatedAt:r.updated_at}));
}
export async function runFill(commands,send,signal,max=20,shouldPause=()=>false){
 if(!Array.isArray(commands)||!Number.isInteger(max)||max<1||max>20)throw Error("FILL_STATE_INVALID");
 let processed=0,generated=0;
 for(const command of commands.slice(0,max)){
  if(signal.aborted)throw Error("FILL_INTERRUPTED");
  if(shouldPause())break;
  const result=await send(command);
  if(result?.ok!==true)throw Error("FILL_UNCONFIRMED: FILL_RESPONSE_UNCONFIRMED");
  if(result.schedule?.id!==command.id)throw Error("FILL_UNCONFIRMED: FILL_RESPONSE_ID_MISMATCH");
  if(!Number.isSafeInteger(result.generated)||result.generated<0||result.generated>56)throw Error("FILL_UNCONFIRMED: FILL_RESPONSE_COUNT_INVALID");
  generated+=result.generated;processed++;
 }
 return {processed,generated,remaining:commands.length-processed};
}
