import {isAdminResponsible} from "../src/lib/task-instructions.mjs";
export const OVERVIEW_SQL=`SELECT j.id,j.scheduled_date AS date,j.status,
json_extract(j.data_json,'$.type') AS type,
json_extract(j.data_json,'$.priority') AS priority,
json_extract(j.data_json,'$.worker') AS worker,
assignment.person_id AS assignedPersonId,
json_extract(j.data_json,'$.managerId') AS managerId,
json_extract(j.data_json,'$.instructions') AS instructions,
json_extract(j.data_json,'$.completedAt') AS completedAt,
json_extract(a.data_json,'$.street') AS street,
json_extract(a.data_json,'$.city') AS city
FROM sa_jobs j LEFT JOIN sa_job_account_assignments assignment ON assignment.organization_id=j.organization_id AND assignment.job_id=j.id LEFT JOIN sa_addresses a ON a.organization_id=j.organization_id AND a.id=j.address_id AND a.deleted_at IS NULL
WHERE j.organization_id=? AND j.deleted_at IS NULL AND j.archived_at IS NULL
AND (j.scheduled_date=? OR (j.status='laukia' AND j.scheduled_date<?))
ORDER BY j.scheduled_date,j.id LIMIT ?`;
const priorities={auksta:0,vidutine:1,zema:2};
const dateFormat=/^\d{4}-\d{2}-\d{2}$/;
export function overviewDate(now=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Vilnius",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now).map(p=>[p.type,p.value]));
 return parts.year+"-"+parts.month+"-"+parts.day;
}
export function buildOverview(date,rows){
 if(typeof date!=="string"||!dateFormat.test(date)||!Array.isArray(rows)||rows.length>1000)throw Error("OVERVIEW_LIMIT_OR_INVALID");
 const jobs=rows.map(r=>{
  if(!r||typeof r.id!=="string"||typeof r.date!=="string"||!dateFormat.test(r.date)||!["laukia","atlikta"].includes(r.status)||!["laiptine","teritorija","patikrinimas","abu","kita"].includes(r.type)||!Object.hasOwn(priorities,r.priority)||!(r.date===date||r.status==="laukia"&&r.date<date))throw Error("OVERVIEW_ROW_INVALID");
  for(const key of ["worker","street","city","completedAt","assignedPersonId","managerId","instructions"])if(r[key]!=null&&typeof r[key]!=="string")throw Error("OVERVIEW_FIELD_INVALID");
  return {id:r.id,date:r.date,status:r.status,type:r.type,priority:r.priority,worker:r.worker||"",street:r.street||"",city:r.city||"",completedAt:r.completedAt||"",assignedPersonId:r.assignedPersonId??undefined,managerId:r.managerId??undefined,adminResponsible:isAdminResponsible(r)};
 });
 const overdue=j=>j.status==="laukia"&&j.date<date,rank=j=>j.status==="atlikta"?2:overdue(j)?0:1;
 jobs.sort((a,b)=>rank(a)-rank(b)||(rank(a)===0&&a.date!==b.date?a.date.localeCompare(b.date):rank(a)===2?b.completedAt.localeCompare(a.completedAt):priorities[a.priority]-priorities[b.priority]));
 const done=jobs.filter(j=>j.status==="atlikta").length;
 return {ok:true,date,jobs,summary:{all:jobs.length,done,pending:jobs.length-done,overdue:jobs.filter(overdue).length}};
}
