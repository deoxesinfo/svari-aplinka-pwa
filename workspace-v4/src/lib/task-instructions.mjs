// Reuse existing instructions; no schema or role expansion.
export const ADMIN_TASK_ID="admin-role";
export const TASK_CHECKLIST=Object.freeze(["Laiptinės","Teritorija","Valymo kokybė","Inventorius"]);
export const isAdminResponsible=job=>!job?.managerId&&(job?.type!=="patikrinimas"||!job?.assignedPersonId)&&typeof job?.instructions==="string"&&job.instructions.split("\n").includes("Atsakingas: Administratorius");
export const withAdminResponsibility=(instructions,admin)=>[admin?"Atsakingas: Administratorius":"",...(instructions||"").split("\n").filter(x=>x!=="Atsakingas: Administratorius")].filter(Boolean).join("\n");
export const isAdminTask=job=>job?.type==="patikrinimas"&&!job.managerId&&!job.assignedPersonId&&typeof job.instructions==="string"&&job.instructions.split("\n").includes("Atsakingas: Administratorius");
export function taskInstructions({admin,checks,instructions,addressInstructions}){
 const selected=TASK_CHECKLIST.filter(x=>checks.includes(x));
 return [admin?"Atsakingas: Administratorius":"",selected.length?"Patikrinti: "+selected.join(", "):"",instructions.trim()||addressInstructions||""].filter(Boolean).join("\n");
}

// Display-only labelling: never rewrite historical instructions or responsibility markers.
export function displayJobInstructions(value){
 const lines=String(value??"").split("\n"),body=[],labels=[];
 for(const line of lines){if(/^(Atsakingas|Patikrinti):/.test(line))labels.push(line);else if(line.trim())body.push(line);}
 if(body.length)labels.push(/^Instrukcija:/.test(body[0])?body.join("\n"):"Instrukcija: "+body.join("\n"));
 return labels.join("\n");
}
