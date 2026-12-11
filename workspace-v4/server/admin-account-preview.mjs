import {MODULES} from "../src/lib/session-contract.mjs";
import {scopeRequest,canScopedRead,scopedQuery,scopePage} from "./scoped-core-contract.mjs";
import {rowOf} from "./core-contract.mjs";
const uuid=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
const kinds=Object.freeze({addresses:"addresses",jobs:"jobs",calendar:"jobs",people:"people"});
export function previewCommand(c){
 if(!c||typeof c!=="object"||Array.isArray(c)||!["module,target","after,module,target"].includes(Object.keys(c).sort().join(","))||!uuid(c.target)||!Object.hasOwn(kinds,c.module))throw Error("ACCOUNT_PREVIEW_INVALID");
 if(Object.hasOwn(c,"after")&&(typeof c.after!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(c.after)))throw Error("ACCOUNT_PREVIEW_INVALID");
 return {target:c.target,input:scopeRequest([["collection",kinds[c.module]],["module",c.module],["presentation","shared"],...(Object.hasOwn(c,"after")?[["after",c.after]]:[])])};
}
// The original administrator cookie authenticates the real actor. No session for the target
// is created, accepted or impersonated. Only this read-only endpoint uses this projection.
export function previewTargetQuery(accessSQL,{org,actor,sessionHash,target}){
 if(!uuid(org)||!uuid(actor)||!uuid(target)||target===actor||typeof sessionHash!=="string"||!sessionHash)throw Error("ACCOUNT_PREVIEW_DENIED");
 return {sql:"SELECT m.user_id AS userId,m.organization_id AS organizationId,m.role,pa.person_id,COALESCE((SELECT json_group_object(g.module,g.access) FROM sa_user_permissions g WHERE g.organization_id=m.organization_id AND g.user_id=m.user_id),'{}') AS permissions_json FROM ("+accessSQL+") a JOIN sa_memberships m ON m.organization_id=a.organizationId JOIN sa_users u ON u.id=m.user_id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=m.user_id AND d.email=u.email COLLATE NOCASE JOIN sa_person_accounts pa ON pa.organization_id=m.organization_id AND pa.user_id=m.user_id JOIN sa_people p ON p.organization_id=pa.organization_id AND p.id=pa.person_id WHERE a.role='admin' AND a.userId=? AND a.organizationId=? AND m.user_id=? AND m.active=1 AND m.role IN ('worker','manager') AND u.password_hash IS NOT NULL AND u.suspended_at IS NULL AND u.deleted_at IS NULL AND d.suspended_at IS NULL AND d.deleted_at IS NULL AND (d.activation_required=0 OR d.activation_completed_at IS NOT NULL) AND (SELECT count(*) FROM sa_memberships WHERE user_id=u.id)=1 AND p.deleted_at IS NULL AND p.status IN ('aktyvus','atostogos') AND json_extract(p.data_json,'$.role')=CASE m.role WHEN 'worker' THEN 'darbuotojas' ELSE 'vadybininkas' END",args:[sessionHash,actor,org,target]};
}
export function previewPrincipal(row,ctx){
 if(!row||row.userId!==ctx.target||row.organizationId!==ctx.org||!uuid(row.person_id)||!["worker","manager"].includes(row.role)||typeof row.permissions_json!=="string")throw Error("ACCOUNT_PREVIEW_DENIED");
 const p=JSON.parse(row.permissions_json);
 if(!p||typeof p!=="object"||Array.isArray(p))throw Error("ACCOUNT_PREVIEW_DENIED");
 return {ok:true,user:{id:row.userId},organization:{id:row.organizationId},role:row.role,permissions:Object.fromEntries(MODULES.map(k=>[k,k==="account"?"edit":["view","edit"].includes(p[k])?p[k]:"none"]))};
}
export function previewReadBatch(accessSQL,ctx,row,input,event,today){
 if(!uuid(event))throw Error("ACCOUNT_PREVIEW_INVALID");
 const principal=previewPrincipal(row,ctx);
 if(!canScopedRead(principal,input.kind,input.module)||input.presentation!=="shared"||kinds[input.module]!==input.kind||input.id!==null)throw Error("ACCOUNT_PREVIEW_DENIED");
 const target=previewTargetQuery(accessSQL,ctx);
 const frozen="SELECT * FROM ("+target.sql+") t WHERE t.role=? AND t.person_id=? AND t.permissions_json=?";
 const binds=[...target.args,row.role,row.person_id,row.permissions_json];
 const audit={sql:"INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json) SELECT ?,?,?,'account.preview.read','account',?,? WHERE EXISTS(SELECT 1 FROM ("+frozen+") p WHERE json_extract(p.permissions_json,?) IN ('view','edit')) RETURNING id",args:[event,ctx.org,ctx.actor,ctx.target,JSON.stringify({module:input.module}),...binds,"$."+input.module]};
 const guarded="SELECT * FROM ("+frozen+") t WHERE EXISTS(SELECT 1 FROM sa_activity_log l WHERE l.id=? AND l.organization_id=? AND l.actor_id=? AND l.subject_id=? AND l.action='account.preview.read')";
 const query=scopedQuery(principal,input,ctx.sessionHash,guarded,today);
 const read={sql:query.sql,args:[...binds,event,ctx.org,ctx.actor,ctx.target,...query.args.slice(1)]};
 return {principal,audit,read};
}
const pick=(item,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(item,k)).map(k=>[k,item[k]]));
export function previewResult(input,out,principal,today,event){
 if(!Array.isArray(out)||out.length!==2||out[0]?.success!==true||out[0].results?.length!==1||out[0].results[0]?.id!==event)throw Error("ACCOUNT_PREVIEW_UNCONFIRMED");
 const result=scopePage(input,out[1],rowOf,today,principal);
 // No private mailbox, personal vehicles, photos, documents, phone, home address,
 // raw JSON or target credentials. Reuse shared staff projections before minimization.
 const keys=input.kind==="addresses"?["id","street","city","type","status","archivedAt","isPriority","stairwellVisitsPerWeek","territoryVisitsPerWeek","entranceDetails","accessCode","territoryAccessCode","waterLocation","toolLocation","territoryToolsLocation","territoryAreaM2","notes"]:input.kind==="people"?["id","name","role","position","positionTitle","employeeCode","showPersonnelGroup","status"]:["id","street","city","type","status","date","startTime","worker"];
 return {ok:true,target:principal.user.id,module:input.module,access:principal.permissions[input.module],items:result.items.map(x=>pick(x,keys)),next:result.next,hasMore:result.next!==null,audited:true};
}
