// Present the existing recurring assignments; do not generate or mutate jobs.
export function employeeWeekPlan(rules,addresses,day=null){
 const byAddress=new Map(addresses.filter(a=>!a.archivedAt&&!a.deletedAt&&a.status!=="sustabdytas"&&a.status!=="nebeaptarnaujamas").map(a=>[a.id,a]));
 const weekly=rules.filter(r=>r.active&&r.recurrence==="weekly"&&byAddress.has(r.address_id));
 const visits=new Set(),days=new Set(),objects=new Map();
 for(const r of weekly)for(const service of r.service_types){
  const ds=service==="laiptine"?r.stair_days:r.yard_days;
  for(const d of ds){
   if(!Number.isInteger(d)||d<1||d>7)continue;
   visits.add(JSON.stringify([r.address_id,service,d]));days.add(d);
   if(day!==null&&d!==day)continue;
   const o=objects.get(r.address_id)||{addressId:r.address_id,services:{laiptine:new Set(),teritorija:new Set()}};
   o.services[service].add(d);objects.set(r.address_id,o);
  }
 }
 const rows=[...objects.values()].map(o=>({addressId:o.addressId,services:Object.fromEntries(Object.entries(o.services).map(([k,v])=>[k,[...v].sort((a,b)=>a-b)]))}));
 return {rows,objectCount:new Set(weekly.map(r=>r.address_id)).size,weeklyVisits:visits.size,workDays:days.size};
}
