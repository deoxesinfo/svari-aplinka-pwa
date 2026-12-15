import {hasInventoryRights,inventoryRights} from "../src/lib/inventory-permissions.mjs";
import {accessTemplate} from "./account-contract.mjs";
import {normalizeRoutePermissions} from "../src/lib/route-permissions.mjs";
const uuid=x=>typeof x==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(x);
const exact=(obj,keys)=>obj&&typeof obj==="object"&&!Array.isArray(obj)&&Object.keys(obj).sort().join(",")===[...keys].sort().join(",");
export const NAMED_TEMPLATE_LIMIT=200;
export function namedTemplateCommand(cmd){
 if(cmd?.action==="delete_named_template"){
  if(!exact(cmd,["action","id","revision"])||!uuid(cmd.id)||!uuid(cmd.revision))throw Error("NAMED_TEMPLATE_INVALID");
  return {action:cmd.action,id:cmd.id,revision:cmd.revision};
 }
 if(cmd?.action!=="save_named_template"||!exact(cmd,["action","id","revision","name","role","permissions",...(Object.hasOwn(cmd,"routePermissions")?["routePermissions"]:[])])||!(cmd.id===null&&cmd.revision===null||uuid(cmd.id)&&uuid(cmd.revision))||typeof cmd.name!=="string")throw Error("NAMED_TEMPLATE_INVALID");
 const name=cmd.name.trim().normalize("NFC"),nameKey=name.toLocaleLowerCase("lt");
 if(!name||name.length>80||nameKey.length>160||/[\u0000-\u001f\u007f]/.test(name))throw Error("NAMED_TEMPLATE_INVALID");
 const base=accessTemplate({action:"save_template",role:cmd.role,permissions:cmd.permissions});
 return {...base,routePermissions:{tabelis:normalizeRoutePermissions(cmd.routePermissions??{}).tabelis,...(hasInventoryRights(cmd.routePermissions)?inventoryRights(cmd.routePermissions):{})},action:cmd.action,id:cmd.id,revision:cmd.revision,name,nameKey};
}
export function readNamedTemplate(row){
 const cmd=namedTemplateCommand({action:"save_named_template",id:row.id,revision:row.revision,name:row.name,role:row.role,permissions:JSON.parse(row.permissions_json),routePermissions:JSON.parse(row.route_permissions_json??"{}")});
 if(typeof row.updated_at!=="string"||!Number.isFinite(Date.parse(row.updated_at)))throw Error("NAMED_TEMPLATE_INVALID");
 return {id:cmd.id,revision:cmd.revision,name:cmd.name,role:cmd.role,permissions:cmd.permissions,routePermissions:cmd.routePermissions,updatedAt:row.updated_at};
}
export async function namedTemplatesReady(db){
 const row=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='sa_named_access_templates'").first();
 return row?.name==="sa_named_access_templates";
}
export async function listNamedTemplates(db,org,auth,args){
 const rows=await db.prepare("SELECT id,name,role,permissions_json,route_permissions_json,revision,updated_at FROM sa_named_access_templates WHERE organization_id=? AND "+auth+" ORDER BY name_key LIMIT "+(NAMED_TEMPLATE_LIMIT+1)).bind(org,...args).all();
 if(rows.success!==true||!Array.isArray(rows.results)||rows.results.length>NAMED_TEMPLATE_LIMIT)throw Error("NAMED_TEMPLATE_LIST_UNCONFIRMED");
 return rows.results.map(readNamedTemplate);
}
export async function writeNamedTemplate(db,cmd,org,actor,auth,args,ids,now){
 const p=namedTemplateCommand(cmd);
 if(p.action==="delete_named_template"){
  const out=await db.prepare("DELETE FROM sa_named_access_templates WHERE organization_id=? AND id=? AND revision=? AND "+auth).bind(org,p.id,p.revision,...args).run();
  if(out.success!==true||out.meta?.changes!==1)return {conflict:true};
  const remaining=await db.prepare("SELECT id FROM sa_named_access_templates WHERE organization_id=? AND id=? AND "+auth).bind(org,p.id,...args).first();
  if(remaining)throw Error("NAMED_TEMPLATE_UNCONFIRMED");
  return {deletedId:p.id};
 }
 const id=p.id??ids.id,rev=ids.revision,rights=JSON.stringify(p.permissions),routeRights=JSON.stringify(p.routePermissions);
 if(!uuid(id)||!uuid(rev))throw Error("NAMED_TEMPLATE_INVALID");
 const out=p.id===null?
  await db.prepare("INSERT INTO sa_named_access_templates(organization_id,id,name,name_key,role,permissions_json,route_permissions_json,revision,updated_at,updated_by) SELECT ?,?,?,?,?,?,?,?,?,? WHERE "+auth+" AND (SELECT count(*) FROM sa_named_access_templates WHERE organization_id=?)<? ON CONFLICT DO NOTHING").bind(org,id,p.name,p.nameKey,p.role,rights,routeRights,rev,now,actor,...args,org,NAMED_TEMPLATE_LIMIT).run():
  await db.prepare("UPDATE sa_named_access_templates SET name=?,name_key=?,role=?,permissions_json=?,route_permissions_json=?,revision=?,updated_at=?,updated_by=? WHERE organization_id=? AND id=? AND revision=? AND "+auth+" AND NOT EXISTS(SELECT 1 FROM sa_named_access_templates WHERE organization_id=? AND name_key=? AND id<>?)").bind(p.name,p.nameKey,p.role,rights,routeRights,rev,now,actor,org,id,p.revision,...args,org,p.nameKey,id).run();
 if(out.success!==true||out.meta?.changes!==1)return {conflict:true};
 const row=await db.prepare("SELECT id,name,role,permissions_json,route_permissions_json,revision,updated_at FROM sa_named_access_templates WHERE organization_id=? AND id=? AND revision=? AND "+auth).bind(org,id,rev,...args).first();
 if(!row||row.permissions_json!==rights||row.route_permissions_json!==routeRights||row.name!==p.name||row.role!==p.role)throw Error("NAMED_TEMPLATE_UNCONFIRMED");
 return {namedTemplate:readNamedTemplate(row)};
}
