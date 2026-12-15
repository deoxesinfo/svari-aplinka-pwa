import {matchesCoreSession} from "../src/lib/core-session-fence.mjs";
import {inventoryRights} from "../src/lib/inventory-permissions.mjs";
import {dispatch} from "../../server/sa-v4-auth.ts";
import {json,cookieValue,sha256} from "../../server/sa-v3-access.ts";
import {CURRENT_ACCESS_SQL} from "../../server/sa-v3-current-access.ts";
import {configuredAuthOrigin,sameOriginPost} from "../../server/security/request-origin.ts";
import {corePreviewAllowed} from "./core-preview-guard.ts";
import {verifyPassword,PASSWORD_ALGORITHM,LEGACY_PASSWORD_ALGORITHM} from "../../server/security/password-kdf.ts";
import {reserveLoginBudget} from "../../server/security/login-throttle.ts";
import {issueManualAccountToken} from "../../server/sa-v3-account-tokens.ts";
import {targetRow} from "./core-target.mjs";
import {prepareAccount,readAccount,accessTemplate,permissions} from "./account-contract.mjs";
import {namedTemplatesReady,listNamedTemplates,namedTemplateCommand,writeNamedTemplate} from "./named-access-templates.mjs";
import {ACCOUNT_SELECT,buildAccountBatch,confirmAccountBatch} from "./account-write-sql.mjs";
import {routePermissionsReady,readRoutePermissions,listRoutePermissions} from "./route-permissions.mjs";
import {normalizeRoutePermissions} from "../src/lib/route-permissions.mjs";
async function body(r){
 if(r.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json"||!r.body)throw Error("ACCOUNT_COMMAND_INVALID");
 const reader=r.body.getReader(),buffer=new Uint8Array(16384);let n=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;if(n+value.length>buffer.length){await reader.cancel();throw Error("ACCOUNT_COMMAND_INVALID");}buffer.set(value,n);n+=value.length;}return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buffer.subarray(0,n)));}
 finally{reader.releaseLock();}
}
// Candidate only: no route, no delivery, no password creation, no non-admin workspace enablement.
export async function accountAdmin(ctx){
 const r=ctx.request,e=ctx.env;
 if(!["GET","POST"].includes(r.method))return json(405,{ok:false,code:"METHOD_NOT_ALLOWED"});
 if(!configuredAuthOrigin(r,e.SA_V4_ORIGIN)||r.method==="POST"&&!sameOriginPost(r))return json(403,{ok:false,code:"ORIGIN_DENIED"});
 const token=cookieValue(r);if(!token)return json(401,{ok:false,code:"LOGIN_REQUIRED"});
 const access=await dispatch({...ctx,request:new Request(r.url,{method:"GET",headers:{cookie:r.headers.get("cookie")||""}})},"access");
 if(access.status!==200)return access;
 const p=await access.json();if(!matchesCoreSession(r,p))return json(403,{ok:false,code:"CORE_SESSION_CHANGED"});if(p.ok!==true||p.role!=="admin"||p.permissions?.account!=="edit"||typeof p.organization?.id!=="string"||typeof p.user?.id!=="string")return json(403,{ok:false,code:"ACCOUNT_ACCESS_DENIED"});
 const org=p.organization.id,actor=p.user.id,db=e.SA_DB;
 const templateAuth="EXISTS(SELECT 1 FROM ("+CURRENT_ACCESS_SQL+") a WHERE a.organizationId=? AND a.userId=? AND a.role='admin')";
 try{
  if(r.method==="GET"){
   const query=new URL(r.url).searchParams;
   if(query.has("permissionHistory")){
    const id=query.get("permissionHistory");
    if([...query.keys()].length!==1||typeof id!=="string"||!(/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i).test(id))return json(400,{ok:false,code:"ACCOUNT_QUERY_INVALID"});
    const hash=await sha256(token);
    const target=await db.prepare("SELECT user_id FROM sa_memberships WHERE organization_id=? AND user_id=? AND role IN ('worker','manager') AND "+templateAuth).bind(org,id,hash,org,actor).first();
    if(!target)return json(404,{ok:false,code:"ACCOUNT_TARGET_UNAVAILABLE"});
    const out=await db.prepare("SELECT e.id,e.details_json,l.created_at AS createdAt,u.display_name AS actorName FROM sa_account_lifecycle_events e JOIN sa_activity_log l ON l.organization_id=e.organization_id AND l.id=e.id AND l.subject_type='account' AND l.subject_id=e.subject_user_id AND l.action='account.permissions' LEFT JOIN sa_users u ON u.id=e.actor_user_id WHERE e.organization_id=? AND e.subject_user_id=? AND e.event_type='account_permissions' AND "+templateAuth+" ORDER BY e.rowid DESC LIMIT 50").bind(org,id,hash,org,actor).all();
    if(out.success!==true||!Array.isArray(out.results))throw Error("ACCOUNT_HISTORY_UNCONFIRMED");
    const history=out.results.map(row=>{const d=JSON.parse(row.details_json);const known=d&&Object.hasOwn(d,"previousPermissions")&&Object.hasOwn(d,"permissions");return {id:row.id,createdAt:row.createdAt,actorName:row.actorName||"Administratorius",previousPermissions:known?permissions(d.previousPermissions):null,permissions:known?permissions(d.permissions):null,previousRoutePermissions:d?.previousRoutePermissions?({...{tabelis:normalizeRoutePermissions(d.previousRoutePermissions).tabelis},...(d.previousInventoryAccess!=null?inventoryRights(d.previousInventoryAccess):{}),...(d.previousEmployeeTabelisAccess!=null?{employeeTabelis:normalizeRoutePermissions({employeeTabelis:d.previousEmployeeTabelisAccess}).employeeTabelis}:{})}):null,routePermissions:d?.routePermissions?({...{tabelis:normalizeRoutePermissions(d.routePermissions).tabelis},...(d.inventoryAccess!=null?inventoryRights(d.inventoryAccess):{}),...(d.employeeTabelisAccess!=null?{employeeTabelis:normalizeRoutePermissions({employeeTabelis:d.employeeTabelisAccess}).employeeTabelis}:{})}):null};});
    return json(200,{ok:true,userId:id,history,deliveryEnabled:false});
   }
   if(new URL(r.url).search)return json(400,{ok:false,code:"ACCOUNT_QUERY_INVALID"});
   const out=await db.prepare(ACCOUNT_SELECT+" ORDER BY u.id LIMIT 501").bind(org).all();
   if(out.success!==true||!Array.isArray(out.results)||out.results.length>500)throw Error("ACCOUNT_LIST_UNCONFIRMED");
   const templates=await db.prepare("SELECT role,permissions_json FROM sa_account_access_templates WHERE organization_id=? AND "+templateAuth).bind(org,await sha256(token),org,actor).all();
   if(templates.success!==true||!Array.isArray(templates.results)||templates.results.length>2)throw Error("ACCOUNT_TEMPLATE_LIST_UNCONFIRMED");
   const map=Object.fromEntries(templates.results.map(t=>{const v=accessTemplate({action:"save_template",role:t.role,permissions:JSON.parse(t.permissions_json)});return [v.role,v.permissions];}));
   const namedReady=await namedTemplatesReady(db);
   const namedTemplates=namedReady?await listNamedTemplates(db,org,templateAuth,[await sha256(token),org,actor]):[];
   const routeReady=await routePermissionsReady(db),routeMap=routeReady?await listRoutePermissions(db,org,templateAuth,[await sha256(token),org,actor]):{};
   return json(200,{ok:true,templates:map,namedReady,namedTemplates,routeReady,accounts:out.results.map(row=>{const a=readAccount(row);return {...a,routePermissions:a.role==="admin"?{tabelis:"edit",employeeTabelis:"edit"}:normalizeRoutePermissions(routeMap[a.userId]??{})};}),deliveryEnabled:false,manualLinksEnabled:e.SA_ACCOUNT_TOKEN_ISSUE_ENABLED==="true",livePermissionsEnabled:e.SA_ACCOUNT_LIVE_PERMISSIONS_ENABLED==="true"});
  }
  let cmd;
  try{cmd=await body(r);if(!cmd||typeof cmd!=="object"||Array.isArray(cmd))throw Error("ACCOUNT_COMMAND_INVALID");}catch{return json(400,{ok:false,code:"ACCOUNT_COMMAND_INVALID"});}
  // Preview-only, authenticated fixed KDF known-answer check; no real credential or account mutation.
  if(cmd.action==="runtime_kdf_probe"){
   if(!corePreviewAllowed(r,e))return json(403,{ok:false,code:"PREVIEW_ONLY"});
   if(Object.keys(cmd).sort().join(",")!=="action,algorithm"||!["legacy","candidate"].includes(cmd.algorithm))return json(400,{ok:false,code:"ACCOUNT_COMMAND_INVALID"});
   const budget=await reserveLoginBudget(db,e.SA_LOGIN_RATE_SECRET,r.headers.get("cf-connecting-ip")||"","preview-kdf-"+actor);
   if(!budget.allowed)return json(budget.status,{ok:false,code:"PROBE_RATE_LIMITED"});
   const candidate=cmd.algorithm==="candidate",algorithm=candidate?PASSWORD_ALGORITHM:LEGACY_PASSWORD_ALGORITHM;
   const salt="2a".repeat(32),expected=candidate?"4e62ea35476853c1a2c7efaf601be7dd472da9525e3e64778dd3ba8ceaf0986d":"af7bcf16cde11c64a524813f04b1dd91afc115950938fe6d67868c50e83ba8b0";
   const start=Date.now();
   try{const pass=await verifyPassword("SA runtime KDF synthetic only",algorithm,salt+":"+expected);return json(200,{ok:true,probe:{algorithm,pass,elapsedMs:Date.now()-start,code:pass?"PASS":"VECTOR_MISMATCH"},deliveryEnabled:false});}
   catch(error){return json(200,{ok:true,probe:{algorithm,pass:false,elapsedMs:Date.now()-start,code:error instanceof Error&&(/iteration counts above|not supported/i.test(error.message))?"KDF_RUNTIME_UNSUPPORTED":"KDF_RUNTIME_FAILED"},deliveryEnabled:false});}
  }
  if(["save_named_template","delete_named_template"].includes(cmd.action)){
   try{namedTemplateCommand(cmd);}catch{return json(400,{ok:false,code:"NAMED_TEMPLATE_INVALID"});}
   if(!await namedTemplatesReady(db))return json(409,{ok:false,code:"NAMED_TEMPLATE_SCHEMA_REQUIRED"});
   const result=await writeNamedTemplate(db,cmd,org,actor,templateAuth,[await sha256(token),org,actor],{id:crypto.randomUUID(),revision:crypto.randomUUID()},new Date().toISOString());
   if(result.conflict)return json(409,{ok:false,code:"NAMED_TEMPLATE_CONFLICT"});
   return json(200,{ok:true,...result,deliveryEnabled:false});
  }
  if(cmd.action==="save_template"){
   let template;try{template=accessTemplate(cmd);}catch{return json(400,{ok:false,code:"ACCOUNT_TEMPLATE_INVALID"});}
   const hash=await sha256(token),rights=JSON.stringify(template.permissions);
   const saved=await db.prepare("INSERT INTO sa_account_access_templates(organization_id,role,permissions_json,updated_at) SELECT ?,?,?,? WHERE "+templateAuth+" ON CONFLICT(organization_id,role) DO UPDATE SET permissions_json=excluded.permissions_json,updated_at=excluded.updated_at").bind(org,template.role,rights,new Date().toISOString(),hash,org,actor).run();
   if(saved.success!==true||saved.meta?.changes!==1)throw Error("ACCOUNT_TEMPLATE_UNCONFIRMED");
   const verify=await db.prepare("SELECT permissions_json FROM sa_account_access_templates WHERE organization_id=? AND role=? AND "+templateAuth).bind(org,template.role,hash,org,actor).first();
   if(verify?.permissions_json!==rights)throw Error("ACCOUNT_TEMPLATE_UNCONFIRMED");
   return json(200,{ok:true,template,deliveryEnabled:false});
  }
  const routeReady=await routePermissionsReady(db);
  if(Object.hasOwn(cmd,"routePermissions")&&!routeReady)return json(409,{ok:false,code:"ROUTE_PERMISSIONS_SCHEMA_REQUIRED"});
  let person=cmd.action==="prepare"?await targetRow(db,"people",org,cmd.personId):null;
  let target=null;
  if(cmd.action!=="prepare"&&typeof cmd.userId==="string"&&cmd.userId.length<=128){
   const out=await db.prepare(ACCOUNT_SELECT+" AND m.user_id=? LIMIT 2").bind(org,cmd.userId).all();
   if(out.success!==true||!Array.isArray(out.results)||out.results.length>1)throw Error("ACCOUNT_TARGET_UNCONFIRMED");
   if(out.results.length){target=readAccount(out.results[0]);if(routeReady)target.routePermissions=await readRoutePermissions(db,org,target.userId); }
  }
  if(cmd.action==="role_change"&&target?.personId)person=await targetRow(db,"people",org,target.personId);
  if(cmd.action==="invite"||cmd.action==="reset_password"){
   if(Object.keys(cmd).sort().join(",")!=="action,revision,userId"||!target||target.revision!==cmd.revision||target.role==="admin"||target.state!==(cmd.action==="invite"?"pending":"active"))return json(409,{ok:false,code:"ACCOUNT_CONFLICT"});
   const link=await issueManualAccountToken(ctx,org,target.userId,cmd.action,cmd.revision);
   if(!link.ok)return json(409,{ok:false,code:"TOKEN_NOT_ISSUED"});
   const url=new URL(cmd.action==="invite"?"/account/activate":"/account/reset",r.url);url.hash="token="+link.token;
   return json(200,{ok:true,account:target,deliveryEnabled:false,manualLink:url.href,expiresAt:link.expiresAt});
  }
  let plan;
  try{plan=prepareAccount(cmd,{id:actor,org},target,person,{user:crypto.randomUUID(),event:crypto.randomUUID()},new Date().toISOString());}
  catch(err){const code=err instanceof Error&&/^ACCOUNT_[A-Z_]+$/.test(err.message)?err.message:"ACCOUNT_COMMAND_INVALID";return json(["ACCOUNT_CONFLICT","ACCOUNT_DELETED","ACCOUNT_STATE_INVALID"].includes(code)?409:400,{ok:false,code});}
  if(plan.action==="permissions"&&e.SA_ACCOUNT_LIVE_PERMISSIONS_ENABLED==="true")plan={...plan,preserveSessions:true};
  const batch=buildAccountBatch(plan,await sha256(token),CURRENT_ACCESS_SQL);
  const out=await db.batch(batch.map(s=>db.prepare(s.sql).bind(...s.args)));
  const confirmed=confirmAccountBatch(batch,out,plan.action);
  if(confirmed.conflict)return json(409,{ok:false,code:"ACCOUNT_CONFLICT"});
  const item=readAccount(confirmed.row);
  if(routeReady){item.routePermissions=await readRoutePermissions(db,org,item.userId);if(plan.routePermissions&&JSON.stringify(item.routePermissions)!==JSON.stringify(plan.routePermissions))throw Error("ROUTE_PERMISSIONS_UNCONFIRMED");}
  if(item.userId!==plan.user||item.revision!==plan.event||plan.action==="prepare"&&item.state!=="pending")throw Error("ACCOUNT_WRITE_UNCONFIRMED");
  if(plan.action==="role_change"){
   const confirmedPerson=await targetRow(db,"people",org,plan.personId);
   if(item.role!==plan.nextRole||!confirmedPerson||confirmedPerson.role!==plan.personRole||confirmedPerson.positionTitle!==plan.positionTitle||JSON.stringify(permissions(Object.fromEntries(Object.entries(item.permissions).filter(([k])=>k!=="account"))))!==JSON.stringify(plan.previousPermissions))throw Error("ACCOUNT_WRITE_UNCONFIRMED");
  }
  return json(plan.action==="prepare"?201:200,{ok:true,account:item,deliveryEnabled:false});
 }catch{return json(503,{ok:false,code:"ACCOUNT_WRITE_UNCONFIRMED"});}
}
