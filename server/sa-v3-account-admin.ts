import {cookieValue,sha256,json,type SAContext,type PreparedD1} from "./sa-v3-access.ts";
import {sameOriginPost} from "./security/request-origin.ts";
import {normalizePermissions} from "./security/account-permissions.ts";
import {SA_API_MODULES} from "./security/authorization.ts";
type BatchResult={success:boolean;meta?:{changes?:number}};
type AdminDB={prepare(sql:string):PreparedD1;batch(statements:PreparedD1[]):Promise<BatchResult[]>};
export type AdminContext=SAContext & {env:SAContext["env"] & {SA_ACCOUNT_ADMIN_ENABLED?:string}};
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL=/^[^\s@\x00-\x1f\x7f]+@[^\s@\x00-\x1f\x7f]+\.[^\s@\x00-\x1f\x7f]+$/;
const ADMIN_SQL="SELECT a.id FROM sa_sessions s JOIN sa_users a ON a.id=s.user_id JOIN sa_memberships m ON m.user_id=a.id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=a.id WHERE s.session_token_hash=? AND m.organization_id=? AND m.role='admin' AND m.active=1 AND s.revoked_at IS NULL AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND a.suspended_at IS NULL AND a.deleted_at IS NULL AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL)";
const TARGET_SQL="SELECT u.id FROM sa_memberships m JOIN sa_users u ON u.id=m.user_id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=u.id WHERE m.organization_id=? AND m.user_id=? AND m.role IN ('manager','worker') AND u.deleted_at IS NULL AND d.deleted_at IS NULL AND (SELECT count(*) FROM sa_memberships WHERE user_id=u.id)=1 AND d.email=u.email COLLATE NOCASE";
export const CREATE_ACCOUNT_SQL="INSERT INTO sa_users(id,email,display_name) SELECT CASE WHEN EXISTS(SELECT a.id FROM sa_sessions s JOIN sa_users a ON a.id=s.user_id JOIN sa_memberships m ON m.user_id=a.id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=a.id WHERE s.session_token_hash=? AND m.organization_id=? AND m.role='admin' AND m.active=1 AND s.revoked_at IS NULL AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND a.suspended_at IS NULL AND a.deleted_at IS NULL AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL)) THEN ? ELSE NULL END,?,?";
export const ACCOUNT_AUDIT_GUARD_SQL="INSERT INTO sa_account_lifecycle_events(id,organization_id,subject_user_id,actor_user_id,event_type) SELECT CASE WHEN EXISTS(SELECT a.id FROM sa_sessions s JOIN sa_users a ON a.id=s.user_id JOIN sa_memberships m ON m.user_id=a.id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=a.id WHERE s.session_token_hash=? AND m.organization_id=? AND m.role='admin' AND m.active=1 AND s.revoked_at IS NULL AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND a.suspended_at IS NULL AND a.deleted_at IS NULL AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL)) AND EXISTS(SELECT u.id FROM sa_memberships m JOIN sa_users u ON u.id=m.user_id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=u.id WHERE m.organization_id=? AND m.user_id=? AND m.role IN ('manager','worker') AND u.deleted_at IS NULL AND d.deleted_at IS NULL AND (SELECT count(*) FROM sa_memberships WHERE user_id=u.id)=1 AND d.email=u.email COLLATE NOCASE) AND ?<>? AND (?<>'delete' OR EXISTS(SELECT 1 FROM sa_users WHERE id=? AND email=? COLLATE NOCASE)) THEN ? ELSE NULL END,?,?,?,?";
export const PERMISSION_UPSERT_SQL="INSERT INTO sa_user_permissions(organization_id,user_id,module,access) VALUES(?,?,?,?) ON CONFLICT(organization_id,user_id,module) DO UPDATE SET access=excluded.access,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')";
export const ACCOUNT_LIST_SQL="SELECT u.id AS userId,u.email,d.display_name AS displayName,m.role,m.active,m.created_at AS createdAt,d.invited_at AS invitedAt,d.suspended_at AS suspendedAt,d.activation_required,d.activation_completed_at,u.password_hash IS NOT NULL AS hasPassword,(SELECT json_group_object(p.module,p.access) FROM sa_user_permissions p WHERE p.organization_id=m.organization_id AND p.user_id=m.user_id) AS permissions_json FROM sa_memberships m JOIN sa_users u ON u.id=m.user_id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=u.id WHERE m.organization_id=? AND u.deleted_at IS NULL AND d.deleted_at IS NULL AND EXISTS(SELECT a.id FROM sa_sessions s JOIN sa_users a ON a.id=s.user_id JOIN sa_memberships m ON m.user_id=a.id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=a.id WHERE s.session_token_hash=? AND m.organization_id=? AND m.role='admin' AND m.active=1 AND s.revoked_at IS NULL AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND a.suspended_at IS NULL AND a.deleted_at IS NULL AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL)) ORDER BY m.created_at,u.id LIMIT 101";
type Actor={id:string};
type Input=Record<string,unknown>;
const fail=(status:number,code:string)=>json(status,{ok:false,code});
const stamp="strftime('%Y-%m-%dT%H:%M:%fZ','now')";
function dbFor(ctx:AdminContext):AdminDB|null{
 const db=ctx.env?.SA_DB as AdminDB|undefined;
 return ctx.env?.SA_ACCOUNT_ADMIN_ENABLED==="true"&&db&&typeof db.batch==="function"?db:null;
}
async function actorFor(ctx:AdminContext,db:AdminDB,organizationId:string){
 const token=cookieValue(ctx.request);
 if(!token||!UUID.test(organizationId))return null;
 const digest=await sha256(token);
 const actor=await db.prepare(ADMIN_SQL).bind(digest,organizationId).first<Actor>();
 return actor?{id:actor.id,digest}:null;
}
/** Internal candidate; future HTTP caller must parse bounded JSON and allowlist keys.
 * Never call with client-provided actor identity. All writes recheck the session
 * and target in the first statement of a transactional D1 batch.
 */
export async function administerAccount(ctx:AdminContext,organizationId:string,input:Input):Promise<Response>{
 if(!sameOriginPost(ctx.request))return fail(403,"ORIGIN_DENIED");
 const db=dbFor(ctx);if(!db)return fail(503,"ACCOUNT_ADMIN_UNAVAILABLE");
 if(!input||typeof input!=="object"||Array.isArray(input)||!UUID.test(organizationId))return fail(400,"INVALID_INPUT");
 const action=input["action"];
 const keysByAction:Record<string,string[]>={list:["action"],create:["action","email","displayName","role","permissions"],permissions:["action","userId","permissions"],suspend:["action","userId"],restore:["action","userId"],delete:["action","userId","confirmation"]};
 if(typeof action!=="string"||!Object.hasOwn(keysByAction,action)||Object.keys(input).some(k=>!keysByAction[action]!.includes(k)))return fail(400,"INVALID_INPUT");
 try{
 const actor=await actorFor(ctx,db,organizationId);if(!actor)return fail(403,"ACCESS_DENIED");
 if(action==="list"){
  const rows=await db.prepare(ACCOUNT_LIST_SQL).bind(organizationId,actor.digest,organizationId).all<{userId:string;email:string;displayName:string;role:string;active:number;createdAt:string;invitedAt:string;suspendedAt:string|null;activation_required:number;activation_completed_at:string|null;hasPassword:number;permissions_json:string}>();
  if(rows.results.length>100)return fail(413,"ACCOUNT_LIST_LIMIT");
  return json(200,{ok:true,accounts:rows.results.map(row=>({userId:row.userId,email:row.email,displayName:row.displayName,role:row.role,active:row.active===1,confirmed:row.hasPassword===1&&(row.activation_required===0||Boolean(row.activation_completed_at)),createdAt:row.createdAt,invitedAt:row.invitedAt,suspendedAt:row.suspendedAt,awaitingPassword:row.activation_required===1&&!row.activation_completed_at,permissions:JSON.parse(row.permissions_json)}))});
 }
 if(action==="create"){
  const email=typeof input["email"]==="string"?input["email"].trim().toLowerCase():"";
  const name=typeof input["displayName"]==="string"?input["displayName"].trim():"";
  const role=input["role"];
  if(email.length>254||!EMAIL.test(email)||name.length>120||/[\x00-\x1f\x7f]/.test(name)||(role!=="worker"&&role!=="manager"))return fail(400,"INVALID_INPUT");
  let permissions;try{permissions=normalizePermissions(role,input["permissions"],true)}catch{return fail(400,"INVALID_PERMISSIONS")}
  const id=crypto.randomUUID();
  const statements=[
   db.prepare(CREATE_ACCOUNT_SQL).bind(actor.digest,organizationId,id,email,name),
   db.prepare("INSERT INTO sa_memberships(organization_id,user_id,role,active) VALUES(?,?,?,1)").bind(organizationId,id,role),
   db.prepare("INSERT INTO sa_account_directory(organization_id,user_id,email,display_name,invited_by,activation_required) VALUES(?,?,?,?,?,1)").bind(organizationId,id,email,name,actor.id),
   ...permissions.map(p=>db.prepare(PERMISSION_UPSERT_SQL).bind(organizationId,id,p.module,p.access)),
   db.prepare("INSERT INTO sa_account_lifecycle_events(id,organization_id,subject_user_id,actor_user_id,event_type) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),organizationId,id,actor.id,"account_created_pending"),
  ];
  const result=await db.batch(statements);if(result.length!==statements.length||result.some(r=>r.success!==true||r.meta?.changes!==1))return fail(503,"ACCOUNT_WRITE_UNCONFIRMED");
  return json(200,{ok:true,userId:id,awaitingPassword:true,invited:false});
 }
 const id=input["userId"];
 if(typeof id!=="string"||!UUID.test(id)||id===actor.id)return fail(400,"INVALID_TARGET");
 if(!await db.prepare(TARGET_SQL).bind(organizationId,id).first<{id:string}>())return fail(403,"ACCESS_DENIED");
 const confirmation=typeof input["confirmation"]==="string"?input["confirmation"].trim().toLowerCase():"";
 if(action==="delete"&&!EMAIL.test(confirmation))return fail(400,"CONFIRM_EMAIL_REQUIRED");
 const statements=[db.prepare(ACCOUNT_AUDIT_GUARD_SQL).bind(actor.digest,organizationId,organizationId,id,actor.id,id,action,id,confirmation,crypto.randomUUID(),organizationId,id,actor.id,action)];
 if(action==="permissions"){
  let permissions;try{permissions=normalizePermissions("worker",input["permissions"],false)}catch{return fail(400,"INVALID_PERMISSIONS")}
  for(const p of permissions)statements.push(db.prepare(PERMISSION_UPSERT_SQL).bind(organizationId,id,p.module,p.access));
 }else{
  const restore=action==="restore";
  statements.push(db.prepare("UPDATE sa_memberships SET active=? WHERE organization_id=? AND user_id=?").bind(restore?1:0,organizationId,id));
  if(action==="delete"){
   const removed="deleted-"+id+"@removed.invalid";
   statements.push(db.prepare("UPDATE sa_users SET email=?,display_name='Pašalinta paskyra',password_hash=NULL,password_algorithm=NULL,suspended_at="+stamp+",deleted_at="+stamp+" WHERE id=?").bind(removed,id));
   statements.push(db.prepare("UPDATE sa_account_directory SET email=?,display_name='Pašalinta paskyra',suspended_at="+stamp+",deleted_at="+stamp+",state_changed_by=? WHERE organization_id=? AND user_id=?").bind(removed,actor.id,organizationId,id));
   statements.push(db.prepare("DELETE FROM sa_user_permissions WHERE organization_id=? AND user_id=?").bind(organizationId,id));
  }else{
   const value=restore?"NULL":stamp;
   statements.push(db.prepare("UPDATE sa_users SET suspended_at="+value+" WHERE id=?").bind(id));
   statements.push(db.prepare("UPDATE sa_account_directory SET suspended_at="+value+",state_changed_by=? WHERE organization_id=? AND user_id=?").bind(actor.id,organizationId,id));
  }
  // Old sessions and invitations must never regain access after restoration.
  statements.push(db.prepare("UPDATE sa_sessions SET revoked_at="+stamp+" WHERE user_id=? AND revoked_at IS NULL").bind(id));
  statements.push(db.prepare("UPDATE sa_account_tokens SET used_at="+stamp+" WHERE user_id=? AND used_at IS NULL").bind(id));
 }
 const result=await db.batch(statements);
 if(result.length!==statements.length||result.some(r=>r.success!==true)||result[0]?.meta?.changes!==1)return fail(503,"ACCOUNT_WRITE_UNCONFIRMED");
 return json(200,{ok:true,action});
 }catch{return fail(503,"ACCOUNT_WRITE_UNCONFIRMED")}
}
