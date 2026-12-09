import {planAccessImport} from "../src/lib/access-import.mjs";
import {sha256,json} from "../../server/sa-v3-access.ts";
const fail=(status,code)=>json(status,{ok:false,code});
const auth=sql=>"EXISTS(SELECT 1 FROM ("+sql+") a WHERE a.organizationId=? AND a.userId=? AND a.role='admin' AND json_extract(a.permissions_json,'$.addresses')='edit')";
export function accessImportStatements(changes,{org,actor,sessionHash,accessSQL,id,now}){
 const input=JSON.stringify(changes.map(c=>({id:c.id,revision:c.revision,details:c.entranceDetails,updatedAt:new Date(Math.max(Date.parse(now),Date.parse(c.revision)+1)).toISOString()})));
 const gate=auth(accessSQL),proof="EXISTS(SELECT 1 FROM sa_activity_log l WHERE l.id=? AND l.organization_id=? AND l.action='address.access_import')";
 return [
  {sql:"INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json,created_at) SELECT ?,?,?,'address.access_import','organization',?,?,? WHERE "+gate+" AND NOT EXISTS(SELECT 1 FROM json_each(?) x WHERE NOT EXISTS(SELECT 1 FROM sa_addresses d WHERE d.organization_id=? AND d.id=json_extract(x.value,'$.id') AND d.updated_at=json_extract(x.value,'$.revision') AND d.archived_at IS NULL AND d.deleted_at IS NULL)) RETURNING id",args:[id,org,actor,org,JSON.stringify({addresses:changes.length,fields:changes.reduce((n,c)=>n+c.fields,0)}),now,sessionHash,org,actor,input,org]},
  {sql:"UPDATE sa_addresses SET data_json=json_set(data_json,'$.entranceDetails',json((SELECT json_extract(x.value,'$.details') FROM json_each(?) x WHERE json_extract(x.value,'$.id')=sa_addresses.id))),updated_at=(SELECT json_extract(x.value,'$.updatedAt') FROM json_each(?) x WHERE json_extract(x.value,'$.id')=sa_addresses.id) WHERE organization_id=? AND id IN(SELECT json_extract(x.value,'$.id') FROM json_each(?)) AND "+proof+" RETURNING id",args:[input,input,org,input,id,org]}
 ];
}
export async function runAccessImport(db,command,{org,actor,sessionHash,accessSQL}){
 try{
  const apply=command.action==="applyAccessImport";
  if(Object.keys(command).sort().join(",")!==(apply?"action,confirmed,digest,rows":"action,rows")||apply&&(command.confirmed!==true||!(/^[a-f0-9]{64}$/).test(command.digest)))return fail(400,"ACCESS_IMPORT_INVALID");
  const result=await db.prepare("SELECT id,data_json,status,updated_at,archived_at,deleted_at FROM sa_addresses WHERE organization_id=? AND deleted_at IS NULL AND "+auth(accessSQL)+" ORDER BY id LIMIT 1001").bind(org,sessionHash,org,actor).all();
  if(result?.success!==true||!Array.isArray(result.results)||result.results.length>1000)return fail(503,"ACCESS_IMPORT_READ_UNCONFIRMED");
  const addresses=result.results.map(r=>({...JSON.parse(r.data_json),id:r.id,status:r.status,updatedAt:r.updated_at,archivedAt:r.archived_at,deletedAt:r.deleted_at}));
  const plan=planAccessImport(command.rows,addresses);
  const digest=await sha256(JSON.stringify({org,actor,rows:command.rows,plan}));
  if(!apply)return json(200,{ok:true,readOnly:true,digest,counts:plan.counts,notices:plan.notices,changes:plan.changes.map(c=>({street:c.street,city:c.city,fields:c.fields}))});
  if(command.digest!==digest||!plan.changes.length)return fail(409,"ACCESS_IMPORT_CHANGED");
  const id=crypto.randomUUID(),now=new Date().toISOString(),q=accessImportStatements(plan.changes,{org,actor,sessionHash,accessSQL,id,now});
  const written=await db.batch(q.map(s=>db.prepare(s.sql).bind(...s.args)));
  if(written.length!==2||written.some(x=>x.success!==true)||written[0].results?.[0]?.id!==id||written[1].results?.length!==plan.changes.length)return fail(409,"ACCESS_IMPORT_CHANGED");
  return json(200,{ok:true,readOnly:false,counts:plan.counts,auditId:id});
 }catch{return fail(503,"ACCESS_IMPORT_UNCONFIRMED");}
}
