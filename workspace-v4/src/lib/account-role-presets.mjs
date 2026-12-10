// UI presets only. The server continues to validate the existing technical role and exact scopes.
export const technicalStaffRole=role=>role==="director"||role==="manager"?"manager":"worker";
export const isDirectorPosition=title=>typeof title==="string"&&["direktorė","direktorius"].includes(title.trim().toLocaleLowerCase("lt"));
// Explicit account selection, not an arbitrary free-text privilege grant.
export const personnelRoleForPreset=role=>role==="worker"?"darbuotojas":["manager","director"].includes(role)?"vadybininkas":null;
export const isManagerPosition=title=>typeof title==="string"&&["vadybininkas","vadybininkė"].includes(title.trim().toLocaleLowerCase("lt"));
export function presetForPerson(person){if(!person)return "worker";if(isDirectorPosition(person.positionTitle))return "director";return person.role==="vadybininkas"||person.position==="vadybininkas"||isManagerPosition(person.positionTitle)?"manager":"worker";}
const defaults=Object.freeze({
 director:Object.freeze({overview:"view",calendar:"edit",jobs:"edit",addresses:"edit",people:"edit",messages:"edit",photos:"edit",inspections:"edit"}),
 manager:Object.freeze({overview:"view",calendar:"edit",jobs:"edit",addresses:"view",people:"view",messages:"edit",photos:"edit",inspections:"edit"}),
 worker:Object.freeze({overview:"view",calendar:"view",jobs:"edit",addresses:"view",people:"none",messages:"edit",photos:"edit",inspections:"none"})
});
export function defaultStaffPermissions(role,templates={}){
 if(!Object.hasOwn(defaults,role))throw Error("STAFF_PRESET_INVALID");
 // Preserve previously saved custom templates for existing roles. Director remains independent.
 const saved=role!=="director"&&templates[role]&&typeof templates[role]==="object"?templates[role]:null;
 const result={};for(const key of [...new Set([...Object.keys(defaults[role]),...["analytics","storage","changes","history","settings"].filter(k=>saved&&Object.hasOwn(saved,k))])]){const v=saved?saved[key]??"none":defaults[role][key];result[key]=["none","view","edit"].includes(v)?v:"none";}
 return result;
}
