// CURRENT_ACCESS_SQL + current admin role grants all edit scopes (same contract as SA access dispatcher).
export const auth=sql=>"EXISTS(SELECT 1 FROM ("+sql+") a WHERE a.organizationId=? AND a.userId=? AND a.role='admin')";
export function accessImportStatements(changes,{org,actor,sessionHash,accessSQL,id,now}){
 const input=JSON.stringify(changes.map(c=>({id:c.id,revision:c.revision,details:c.entranceDetails,updatedAt:new Date(Math.max(Date.parse(now),Date.parse(c.revision)+1)).toISOString()})));
 const gate=auth(accessSQL),proof="EXISTS(SELECT 1 FROM sa_activity_log l WHERE l.id=? AND l.organization_id=? AND l.action='address.access_import')";
 return [
  {sql:"INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json,created_at) SELECT ?,?,?,'address.access_import','organization',?,?,? WHERE "+gate+" AND NOT EXISTS(SELECT 1 FROM json_each(?) x WHERE NOT EXISTS(SELECT 1 FROM sa_addresses d WHERE d.organization_id=? AND d.id=json_extract(x.value,'$.id') AND d.updated_at=json_extract(x.value,'$.revision') AND d.archived_at IS NULL AND d.deleted_at IS NULL)) RETURNING id",args:[id,org,actor,org,JSON.stringify({addresses:changes.length,fields:changes.reduce((n,c)=>n+c.fields,0)}),now,sessionHash,org,actor,input,org]},
  {sql:"UPDATE sa_addresses SET data_json=json_set(data_json,'$.entranceDetails',json((SELECT json_extract(x.value,'$.details') FROM json_each(?) x WHERE json_extract(x.value,'$.id')=sa_addresses.id))),updated_at=(SELECT json_extract(x.value,'$.updatedAt') FROM json_each(?) x WHERE json_extract(x.value,'$.id')=sa_addresses.id) WHERE organization_id=? AND id IN(SELECT json_extract(x.value,'$.id') FROM json_each(?) x) AND "+proof+" RETURNING id",args:[input,input,org,input,id,org]}
 ];
}
