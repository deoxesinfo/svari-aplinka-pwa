import {planAccessImport} from "../src/lib/access-import.mjs";
import {sha256,json} from "../../server/sa-v3-access.ts";
const fail=(status,code)=>json(status,{ok:false,code});
import {auth,accessImportStatements,verifyAccessImportReadback} from "./access-import-sql.mjs";
export async function runAccessImport(db,command,{org,actor,sessionHash,accessSQL}){
 try{
  const apply=command.action==="applyAccessImport";
  if(Object.keys(command).sort().join(",")!==(apply?"action,confirmed,digest,rows":"action,rows")||apply&&(command.confirmed!==true||!(/^[a-f0-9]{64}$/).test(command.digest)))return fail(400,"ACCESS_IMPORT_INVALID");
  const result=await db.prepare("SELECT id,data_json,status,updated_at,archived_at,deleted_at FROM sa_addresses WHERE organization_id=? AND deleted_at IS NULL AND "+auth(accessSQL)+" ORDER BY id LIMIT 1001").bind(org,sessionHash,org,actor).all();
  if(result?.success!==true||!Array.isArray(result.results)||result.results.length>1000)return fail(503,"ACCESS_IMPORT_READ_UNCONFIRMED");
  const allowed=await db.prepare("SELECT 1 AS allowed WHERE "+auth(accessSQL)).bind(sessionHash,org,actor).first();if(allowed?.allowed!==1)return fail(403,"CORE_ACCESS_DENIED");
  const addresses=result.results.map(r=>({...JSON.parse(r.data_json),id:r.id,status:r.status,updatedAt:r.updated_at,archivedAt:r.archived_at,deletedAt:r.deleted_at}));
  const plan=planAccessImport(command.rows,addresses);
  const digest=await sha256(JSON.stringify({org,actor,rows:command.rows,plan}));
  if(!apply)return json(200,{ok:true,readOnly:true,digest,counts:plan.counts,notices:plan.notices,changes:plan.changes.map(c=>({street:c.street,city:c.city,fields:c.fields}))});
  if(command.digest!==digest||!plan.changes.length)return fail(409,"ACCESS_IMPORT_CHANGED");
  const id=crypto.randomUUID(),now=new Date().toISOString(),q=accessImportStatements(plan.changes,{org,actor,sessionHash,accessSQL,id,now});
  const written=await db.batch(q.map(s=>db.prepare(s.sql).bind(...s.args)));
  if(written.length!==2||written.some(x=>x.success!==true))return fail(503,"ACCESS_IMPORT_UNCONFIRMED");if(written[0].results?.length===0&&written[1].results?.length===0)return fail(409,"ACCESS_IMPORT_CHANGED");if(written[0].results?.[0]?.id!==id||written[1].results?.length!==plan.changes.length||written[1].results.some(x=>!plan.changes.some(c=>c.id===x.id)))return fail(503,"ACCESS_IMPORT_UNCONFIRMED");
  const readback=await db.prepare("SELECT id,data_json,status,updated_at,archived_at,deleted_at FROM sa_addresses WHERE organization_id=? AND id IN (SELECT value FROM json_each(?)) AND "+auth(accessSQL)).bind(org,JSON.stringify(plan.changes.map(c=>c.id)),sessionHash,org,actor).all();
  if(readback?.success!==true||!Array.isArray(readback.results)||!verifyAccessImportReadback(plan.changes,result.results,readback.results,now))return fail(503,"ACCESS_IMPORT_UNCONFIRMED");
  return json(200,{ok:true,readOnly:false,verified:true,counts:plan.counts,auditId:id});
 }catch{return fail(503,"ACCESS_IMPORT_UNCONFIRMED");}
}
