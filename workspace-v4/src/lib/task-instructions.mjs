// Reuse existing instructions; no schema or role expansion.
export const ADMIN_TASK_ID="admin-role";
export const TASK_CHECKLIST=Object.freeze(["Laiptinės","Teritorija","Valymo kokybė","Inventorius"]);
export const isAdminTask=job=>job?.type==="patikrinimas"&&!job.managerId&&!job.assignedPersonId&&typeof job.instructions==="string"&&job.instructions.split("\n").includes("Atsakingas: Administratorius");
export function taskInstructions({admin,checks,instructions,addressInstructions}){
 const selected=TASK_CHECKLIST.filter(x=>checks.includes(x));
 return [admin?"Atsakingas: Administratorius":"",selected.length?"Patikrinti: "+selected.join(", "):"",instructions.trim()||addressInstructions||""].filter(Boolean).join("\n");
}
