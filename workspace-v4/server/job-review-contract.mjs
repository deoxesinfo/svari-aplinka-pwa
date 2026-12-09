// Only an assigned active manager with explicit module edit permission may write.
export function managerReviewAllowed(p,action){
 return p?.ok===true&&p.role==="manager"&&typeof p.user?.id==="string"&&typeof p.organization?.id==="string"&&p.permissions?.jobs==="edit"&&(action==="comment"||action==="inspection"&&p.permissions?.inspections==="edit"||action==="cancelOverdue"&&p.permissions?.calendar==="edit");
}
export function managerReviewGuard(p,action,id,sessionHash,accessSQL){
 if(!managerReviewAllowed(p,action)||typeof id!=="string"||!id||id.length>128||!accessSQL)throw Error("CORE_ACCESS_DENIED");
 return {sql:"SELECT 1 FROM ("+accessSQL+") x JOIN sa_person_accounts pa ON pa.organization_id=x.organizationId AND pa.user_id=x.userId JOIN sa_people p ON p.organization_id=pa.organization_id AND p.id=pa.person_id JOIN sa_jobs j ON j.organization_id=x.organizationId JOIN sa_addresses d ON d.organization_id=j.organization_id AND d.id=j.address_id JOIN sa_job_account_assignments a ON a.organization_id=j.organization_id AND a.job_id=j.id WHERE x.userId=? AND x.organizationId=? AND x.role='manager' AND json_extract(x.permissions_json,'$.jobs')='edit'"+(action==="inspection"?" AND json_extract(x.permissions_json,'$.inspections')='edit'":action==="cancelOverdue"?" AND json_extract(x.permissions_json,'$.calendar')='edit'":"")+" AND p.deleted_at IS NULL AND p.status IN('aktyvus','atostogos') AND json_extract(p.data_json,'$.role')='vadybininkas' AND j.id=? AND j.deleted_at IS NULL AND j.archived_at IS NULL AND d.deleted_at IS NULL AND d.archived_at IS NULL AND d.status NOT IN('sustabdytas','nebeaptarnaujamas') AND json_extract(j.data_json,'$.managerId')=p.id AND (a.manager_user_id IS NULL OR a.manager_user_id=x.userId) LIMIT 1",args:[sessionHash,p.user.id,p.organization.id,id]};
}
export function reviewProjection(item,showInspection=true){
 return {id:item.id,updatedAt:item.updatedAt,status:item.status,...(showInspection?{inspection:item.inspection??null}:{}),comments:(item.comments??[]).map(c=>({id:c.id,at:c.at,text:c.text,...(c.authorName?{authorName:c.authorName}:{}),...(c.authorRole?{authorRole:c.authorRole}:{})}))};
}
