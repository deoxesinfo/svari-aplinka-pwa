import {applicationJobAction,applicationAddressAction,companyWorkEdit} from "../src/lib/application-access.mjs";
export function applicationWriteAllowed(p,entity,action){
 if(p?.ok!==true||!["admin","worker","manager"].includes(p.role)||typeof p.user?.id!=="string"||!p.user.id||typeof p.organization?.id!=="string"||!p.organization.id)return false;
 return entity==="jobs"?applicationJobAction(p,action):entity==="addresses"?applicationAddressAction(p,action):false;
}
export function applicationWriteGuard(p,entity,action,id,sessionHash,accessSQL){
 if(!applicationWriteAllowed(p,entity,action)||p.role==="admin"||typeof sessionHash!=="string"||!sessionHash||!accessSQL||action!=="create"&&(typeof id!=="string"||!id||id.length>128))throw Error("CORE_ACCESS_DENIED");
 const grants=new Map();
 if(entity==="addresses"){grants.set("addresses","edit");if(["archive","restore"].includes(action)){if(p.role!=="manager"||p.permissions?.calendar!=="edit")grants.set("jobs","edit");grants.set("calendar","edit");}}
 else{
  // A calendar-edit manager uses the same server transaction guard without a Jobs page grant.
  if(p.role==="manager"&&p.permissions?.calendar==="edit")grants.set("calendar","edit");
  else{grants.set("jobs","edit");if(companyWorkEdit(p)||!["comment","inspection"].includes(action))grants.set("calendar","edit");}
  if(action==="inspection")grants.set("inspections","edit");
  if(["transfer","create","update"].includes(action))grants.set("people","view");
  if(action==="temporaryTransfer")grants.set("people","edit");
  if(["create","update"].includes(action))grants.set("addresses","view");
 }
 const required=[...grants].map(([key,level])=>"json_extract(x.permissions_json,'$."+key+"') "+(level==="edit"?"='edit'":"IN('view','edit')")).join(" AND ");
 const table=entity==="jobs"?"sa_jobs":"sa_addresses";
 const target=action==="create"?"":" AND EXISTS(SELECT 1 FROM "+table+" t WHERE t.organization_id=x.organizationId AND t.id=? AND t.deleted_at IS NULL"+(action==="restore"?" AND t.archived_at IS NOT NULL":action==="update"&&entity==="addresses"?"":" AND t.archived_at IS NULL")+")";
 const sql="SELECT 1 FROM ("+accessSQL+") x JOIN sa_person_accounts pa ON pa.organization_id=x.organizationId AND pa.user_id=x.userId JOIN sa_people p ON p.organization_id=pa.organization_id AND p.id=pa.person_id WHERE x.userId=? AND x.organizationId=? AND x.role=? AND x.role IN('worker','manager') AND "+required+" AND p.deleted_at IS NULL AND p.status IN('aktyvus','atostogos') AND json_extract(p.data_json,'$.role')=CASE x.role WHEN 'worker' THEN 'darbuotojas' ELSE 'vadybininkas' END"+target+" LIMIT 1";
 return {sql,args:[sessionHash,p.user.id,p.organization.id,p.role,...(action==="create"?[]:[id])]};
}

// Same grant predicate in the preflight and in the transaction's audit SELECT.
// No client-supplied SQL or privilege substitution.
export function applicationScheduleActorSQL(accessSQL){
 return "EXISTS(SELECT 1 FROM ("+accessSQL+") a WHERE a.userId=? AND a.organizationId=? AND (a.role='admin' OR (a.role IN('worker','manager') AND json_extract(a.permissions_json,'$.addresses')='edit' AND json_extract(a.permissions_json,'$.people') IN('view','edit') AND (a.role='manager' OR json_extract(a.permissions_json,'$.jobs')='edit') AND json_extract(a.permissions_json,'$.calendar')='edit' AND EXISTS(SELECT 1 FROM sa_person_accounts pa JOIN sa_people p ON p.organization_id=pa.organization_id AND p.id=pa.person_id WHERE pa.organization_id=a.organizationId AND pa.user_id=a.userId AND p.deleted_at IS NULL AND p.status IN('aktyvus','atostogos') AND json_extract(p.data_json,'$.role')=CASE a.role WHEN 'worker' THEN 'darbuotojas' ELSE 'vadybininkas' END))))";
}

export function applicationPersonActorSQL(accessSQL){
 return "EXISTS(SELECT 1 FROM ("+accessSQL+") a WHERE a.userId=? AND a.organizationId=? AND a.role IN('worker','manager') AND json_extract(a.permissions_json,'$.people')='edit' AND EXISTS(SELECT 1 FROM sa_person_accounts pa JOIN sa_people p ON p.organization_id=pa.organization_id AND p.id=pa.person_id WHERE pa.organization_id=a.organizationId AND pa.user_id=a.userId AND p.deleted_at IS NULL AND p.status IN('aktyvus','atostogos') AND json_extract(p.data_json,'$.role')=CASE a.role WHEN 'worker' THEN 'darbuotojas' ELSE 'vadybininkas' END))";
}
