// V4.1 account administration contract. No credentials, tokens or email delivery.
import {normalizeRoutePermissions} from "../src/lib/route-permissions.mjs";
import {personnelRoleForPreset,technicalStaffRole,isDirectorPosition,presetForPerson} from "../src/lib/account-role-presets.mjs";
export const MODULES=Object.freeze(["overview","calendar","jobs","addresses","people","messages","analytics","photos","storage","inspections","changes","history","settings"]);
function obj(x){return x!==null&&typeof x==="object"&&!Array.isArray(x);}
function uuid(x){return typeof x==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(x);}
function strictKeys(x,keys){if(!obj(x)||Object.keys(x).sort().join(",")!==[...keys].sort().join(","))throw Error("ACCOUNT_COMMAND_INVALID");}
export function permissions(input={}){
 if(!obj(input)||Object.keys(input).some(k=>!MODULES.includes(k)||!["none","view","edit"].includes(input[k])))throw Error("ACCOUNT_PERMISSIONS_INVALID");
 return Object.fromEntries(MODULES.map(k=>[k,input[k]??"none"]));
}
export function normalizeEmail(v){
 if(typeof v!=="string")throw Error("ACCOUNT_EMAIL_INVALID");
 const e=v.trim().toLowerCase();
 if(e.length>254||!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(e)||e.split("@")[0].length>64||e.split("@")[0].startsWith(".")||e.split("@")[0].endsWith(".")||e.includes("..")||e.endsWith(".invalid"))throw Error("ACCOUNT_EMAIL_INVALID");
 return e;
}
export function readAccount(row){
 if(!obj(row)||!uuid(row.user_id)||!["admin","worker","manager"].includes(row.role)||![0,1].includes(row.active)||![0,1].includes(row.activation_required)||![0,1].includes(row.password_set)||typeof row.email!=="string"||typeof row.display_name!=="string"||row.person_id!==null&&!uuid(row.person_id)||row.revision!==""&&!uuid(row.revision))throw Error("ACCOUNT_ROW_INVALID");
 const p=JSON.parse(row.permissions_json);
 const map=row.role==="admin"?Object.fromEntries(MODULES.map(k=>[k,"edit"])):permissions(Object.fromEntries(Object.entries(p).filter(([k])=>k!=="account")));
 const deleted=Boolean(row.deleted_at||row.user_deleted_at),suspended=Boolean(row.suspended_at||row.user_suspended_at)||row.active!==1;
 const confirmed=row.activation_required===0||Boolean(row.activation_completed_at);
 return {userId:row.user_id,personId:row.person_id,email:row.email==="cloudflare-admin@sa.invalid"||deleted&&row.email==="removed-"+row.user_id+"@sa.invalid"?"":row.email,displayName:row.display_name,role:row.role,active:!deleted&&!suspended,confirmed,awaitingPassword:!confirmed||(!row.password_set&&row.role!=="admin"),state:deleted?"deleted":suspended?"suspended":confirmed&&(row.password_set||row.role==="admin")?"active":"pending",createdAt:row.created_at,invitedAt:row.invited_at,invitationExpiresAt:typeof row.invitation_expires_at==='string'&&Number.isFinite(Date.parse(row.invitation_expires_at))?row.invitation_expires_at:null,suspendedAt:row.suspended_at,deletedAt:row.deleted_at,permissions:{...map,account:"edit"},revision:row.revision};
}
export function prepareAccount(command,actor,target,person,ids,now){
 if(!obj(command)||!uuid(actor?.id)||!uuid(actor?.org)||!uuid(ids?.event)||typeof now!=="string"||!Number.isFinite(Date.parse(now)))throw Error("ACCOUNT_COMMAND_INVALID");
 if(command.action==="prepare"){
  const initialPermissions=Object.hasOwn(command,"permissions");
  const route=Object.hasOwn(command,"routePermissions"),explicitRole=Object.hasOwn(command,"staffRole");
  strictKeys(command,[...(initialPermissions?["action","personId","email","permissions"]:["action","personId","email"]),...(route?["routePermissions"]:[]),...(explicitRole?["staffRole"]:[])]);
  if(!uuid(command.personId)||!uuid(ids.user)||ids.user===actor.id||!person||person.id!==command.personId||!["darbuotojas","vadybininkas"].includes(person.role)||!["aktyvus","atostogos"].includes(person.status)||typeof person.updatedAt!=="string"||typeof person.name!=="string"||!person.name.trim())throw Error("ACCOUNT_PERSON_INVALID");
  if(explicitRole&&(personnelRoleForPreset(command.staffRole)!==person.role||command.staffRole==="director"&&!isDirectorPosition(person.positionTitle)||command.staffRole==="manager"&&isDirectorPosition(person.positionTitle)))throw Error("ACCOUNT_ROLE_MISMATCH");
  if(personnelRoleForPreset(presetForPerson(person))!==person.role)throw Error("ACCOUNT_ROLE_MISMATCH");
  return {action:"prepare",org:actor.org,actor:actor.id,user:ids.user,event:ids.event,now,personId:person.id,personRevision:person.updatedAt,personRole:person.role,personStatus:person.status,email:normalizeEmail(command.email),name:person.name,role:person.role==="darbuotojas"?"worker":"manager",permissions:permissions(initialPermissions?command.permissions:{}),initialPermissions,...(route?{routePermissions:normalizeRoutePermissions(command.routePermissions)}:{})};
 }
 if(command.action==="role_change"){
  strictKeys(command,["action","userId","revision","staffRole","personRevision"]);
  const personRole=personnelRoleForPreset(command.staffRole),role=technicalStaffRole(command.staffRole);
  if(!personRole||!uuid(command.userId)||command.userId===actor.id||!target||target.userId!==command.userId||!["worker","manager"].includes(target.role)||target.revision!==command.revision||target.state==="deleted"||!person||person.id!==target.personId||person.updatedAt!==command.personRevision||!["aktyvus","atostogos"].includes(person.status)||!["darbuotojas","vadybininkas"].includes(person.role))throw Error("ACCOUNT_CONFLICT");
  const position=personRole==="vadybininkas"?"vadybininkas":person.role==="darbuotojas"&&person.position!=="vadybininkas"?person.position??"kita":"kita";
  const positionTitle=command.staffRole==="director"?(isDirectorPosition(person.positionTitle)?person.positionTitle.trim():"Direktorė"):command.staffRole==="manager"?"Vadybininkas":person.role==="darbuotojas"&&!isDirectorPosition(person.positionTitle)?person.positionTitle??"":"";
  return {action:"role_change",org:actor.org,actor:actor.id,user:target.userId,event:ids.event,now,expectedRevision:target.revision,expectedState:target.state,role:target.role,nextRole:role,personId:person.id,personRevision:person.updatedAt,previousPersonRole:person.role,personRole,position,positionTitle,previousPermissions:permissions(Object.fromEntries(Object.entries(target.permissions??{}).filter(([key])=>key!=="account")))};
 }
 if(!["permissions","suspend","restore","delete"].includes(command.action))throw Error("ACCOUNT_COMMAND_INVALID");
 const route=command.action==="permissions"&&Object.hasOwn(command,"routePermissions");
 strictKeys(command,command.action==="permissions"?["action","userId","revision","permissions",...(route?["routePermissions"]:[])]:command.action==="delete"?["action","userId","revision","confirmation"]:["action","userId","revision"]);
 if(!uuid(command.userId)||command.userId===actor.id||!target||target.userId!==command.userId||!["worker","manager"].includes(target.role)||target.revision!==command.revision)throw Error("ACCOUNT_CONFLICT");
 if(target.state==="deleted"&&(command.action!=="delete"||!target.email))throw Error("ACCOUNT_DELETED");
 if(command.action==="suspend"&&target.state==="suspended"||command.action==="restore"&&target.state!=="suspended")throw Error("ACCOUNT_STATE_INVALID");
 if(command.action==="delete"&&(typeof command.confirmation!=="string"||command.confirmation.trim().toLowerCase()!==target.email.toLowerCase()))throw Error("ACCOUNT_CONFIRMATION_INVALID");
 return {action:command.action,org:actor.org,actor:actor.id,user:target.userId,event:ids.event,now,expectedRevision:target.revision,expectedState:target.state,role:target.role,...(command.action==="permissions"?{permissions:permissions(command.permissions),previousPermissions:permissions(Object.fromEntries(Object.entries(target.permissions??{}).filter(([key])=>key!=="account"))),...(route?{routePermissions:normalizeRoutePermissions(command.routePermissions),previousRoutePermissions:normalizeRoutePermissions(target.routePermissions??{})}:{})}:{})};
}

export const STAFF_TEMPLATE_MODULES=Object.freeze(["overview","calendar","jobs","addresses","people","messages","photos","inspections"]);
export function accessTemplate(command){
 strictKeys(command,["action","role","permissions"]);
 if(command.action!=="save_template"||!["worker","manager"].includes(command.role))throw Error("ACCOUNT_TEMPLATE_INVALID");
 const map=permissions(command.permissions);
 if(Object.entries(map).some(([key,value])=>!STAFF_TEMPLATE_MODULES.includes(key)&&value!=="none"))throw Error("ACCOUNT_TEMPLATE_INVALID");
 return {role:command.role,permissions:map};
}
