import {ADMIN_TASK_ID} from "./task-instructions.mjs";
import {defaultJobPerson,OWN_PERSON_UNAVAILABLE,matchesJobPerson} from "./job-list-filter.mjs";
// Only existing authorized personnel and the already scoped own identity are used.
export function dashboardPersonOptions(people,session){
 const options=people.filter(p=>["darbuotojas","vadybininkas"].includes(p.role)&&p.status!=="nebedirba").map(p=>({id:p.id,name:p.name}));
 if(session?.role==="admin"||session?.role==="manager")options.push({id:ADMIN_TASK_ID,name:"Administratorius"});
 const own=defaultJobPerson(session);
 if(own!==OWN_PERSON_UNAVAILABLE&&!options.some(p=>p.id===own))options.push({id:own,name:"Mano darbai"});
 return options.sort((a,b)=>a.name.localeCompare(b.name,"lt"));
}
export function filterDashboard(overview,person,options){
 if(!overview||!person||!Array.isArray(overview.jobs))return overview;
 const name=options.find(p=>p.id===person)?.name,own=person===ADMIN_TASK_ID;
 const jobs=overview.jobs.filter(j=>own?j.adminResponsible===true:matchesJobPerson(j,person,name==="Mano darbai"?undefined:name));
 const done=jobs.filter(j=>j.status==="atlikta").length;
 return {...overview,jobs,summary:{all:jobs.length,done,pending:jobs.length-done,overdue:jobs.filter(j=>j.status==="laukia"&&j.date<overview.date).length}};
}
