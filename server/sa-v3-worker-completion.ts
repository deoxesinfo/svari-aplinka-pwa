import {cookieValue,sha256,json,type SAContext} from "./sa-v3-access.ts";
import {sameOriginPost} from "./security/request-origin.ts";
export const COMPLETE_OWN_JOB_SQL="WITH actor AS (\n SELECT u.id FROM sa_sessions s JOIN sa_users u ON u.id=s.user_id\n JOIN sa_memberships m ON m.user_id=u.id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=u.id\n WHERE s.session_token_hash=? AND m.organization_id=? AND m.role='worker' AND m.active=1\n AND s.revoked_at IS NULL AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')\n AND u.suspended_at IS NULL AND u.deleted_at IS NULL AND d.suspended_at IS NULL AND d.deleted_at IS NULL\n AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL)\n AND EXISTS(SELECT 1 FROM sa_user_permissions p WHERE p.organization_id=m.organization_id AND p.user_id=u.id AND p.module='jobs' AND p.access='edit')\n)\nUPDATE sa_jobs SET status='atlikta',\n data_json=json_insert(json_set(data_json,'$.status','atlikta','$.completedAt',?),'$.history[#]',json_object('at',?,'text','Darbas užbaigtas po naujos GPS patikros')),\n updated_at=?\n WHERE organization_id=? AND id=? AND status='laukia' AND archived_at IS NULL AND deleted_at IS NULL\n AND json_extract(data_json,'$.archivedAt') IS NULL AND json_extract(data_json,'$.deletedAt') IS NULL\n AND EXISTS(SELECT 1 FROM sa_addresses a WHERE a.organization_id=sa_jobs.organization_id AND a.id=sa_jobs.address_id AND a.archived_at IS NULL AND a.deleted_at IS NULL)\n AND EXISTS(SELECT 1 FROM sa_job_account_assignments ja JOIN actor a ON a.id=ja.user_id WHERE ja.organization_id=sa_jobs.organization_id AND ja.job_id=sa_jobs.id)\n AND EXISTS(SELECT 1 FROM sa_photo_metadata p JOIN sa_photo_gps_proofs g ON g.organization_id=p.organization_id AND g.photo_id=p.id JOIN actor a ON a.id=p.uploaded_by\n WHERE p.organization_id=sa_jobs.organization_id AND p.job_id=sa_jobs.id AND p.address_id=sa_jobs.address_id AND p.trashed_at IS NULL AND p.purged_at IS NULL\n AND p.created_at>=strftime('%Y-%m-%dT%H:%M:%fZ','now','-24 hours') AND p.created_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now')\n AND g.verified_at>=strftime('%Y-%m-%dT%H:%M:%fZ','now','-24 hours') AND g.verified_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now'))\n RETURNING id";
const UUID=/^[a-f0-9]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type Context=SAContext & {env:SAContext["env"] & {SA_ASSIGNMENT_SCHEMA_READY?:string;SA_WORKER_COMPLETION_ENABLED?:string}};
/** Internal candidate, no route. Own assigned job and own server-created
 * GPS photo proof within 24h. Does not itself upload/verify R2 photo.
 * Repeated completion cannot mutate history twice. No generic JSON write.
 */
export async function completeOwnJob(ctx:Context,id:string):Promise<Response>{
 const fail=(status:number,code:string)=>json(status,{ok:false,code});
 if(!sameOriginPost(ctx.request))return fail(403,"ORIGIN_DENIED");
 if(ctx.env?.SA_ASSIGNMENT_SCHEMA_READY!=="true"||ctx.env?.SA_WORKER_COMPLETION_ENABLED!=="true"||!ctx.env.SA_DB)return fail(503,"COMPLETION_UNAVAILABLE");
 const token=cookieValue(ctx.request),org=ctx.request.headers.get("x-organization-id")||"";
 if(!token)return fail(401,"LOGIN_REQUIRED");
 if(!UUID.test(org)||!UUID.test(id))return fail(400,"INVALID_INPUT");
 try{
 const now=new Date().toISOString();
 const result=await ctx.env.SA_DB.prepare(COMPLETE_OWN_JOB_SQL).bind(await sha256(token),org,now,now,now,org,id).first<{id:string}>();
 return result?.id===id?json(200,{ok:true,id}):fail(409,"JOB_OR_GPS_PROOF_UNAVAILABLE");
 }catch{return fail(503,"COMPLETION_UNCONFIRMED");}
}
