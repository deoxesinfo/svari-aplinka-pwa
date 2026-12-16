import {tabelisActorClause} from "./route-permissions.mjs";
import {validManualWorkCommand,latestManualWork,manualWorkKey} from "../src/lib/tabelis-manual.mjs";
import {makeTabelis} from "../src/lib/tabelis-report.mjs";
export function manualWorkStatement(source,c,ctx){
 if(!validManualWorkCommand(c,ctx.today))throw Error("TABELIS_MANUAL_INVALID");
 const person=source.people.find(p=>p.id===c.personId&&p.role==="darbuotojas"&&!p.deletedAt),address=source.addresses.find(a=>a.id===c.addressId&&!a.deletedAt&&(a.type===c.service||a.type==="abu"));
 if(!person||!address)throw Error("TABELIS_MANUAL_TARGET");
 const previous=latestManualWork(source.manualWork).get(manualWorkKey(c));
 if((previous?.id??null)!==c.expectedId||c.quantity===null&&previous?.quantity==null)throw Error("TABELIS_MANUAL_CONFLICT");
 const entries=makeTabelis(source,c.month,ctx.today,c.service,{person:c.personId,address:c.addressId}).entries;
 if(c.quantity!==null&&entries.some(e=>e.day===c.day&&e.personId===c.personId&&e.addressId===c.addressId&&e.status==="done"&&!e.manual))throw Error("TABELIS_MANUAL_AUTOMATIC");
 const auth="EXISTS(SELECT 1 FROM ("+ctx.accessSQL+") a WHERE a.organizationId=? AND a.userId=? AND "+tabelisActorClause(ctx.staff,"edit")+")";
 const latest="(SELECT id FROM sa_activity_log WHERE organization_id=? AND subject_type='tabelis_manual' AND subject_id=? AND action='tabelis.manualWork' AND json_extract(details_json,'$.personId')=? AND json_extract(details_json,'$.addressId')=? AND json_extract(details_json,'$.day')=? AND json_extract(details_json,'$.service')=? ORDER BY created_at DESC,id DESC LIMIT 1)";
 const stamp=new Date(Math.max(Date.parse(ctx.now),previous?Date.parse(previous.createdAt)+1:0)).toISOString();
 const data={personId:c.personId,addressId:c.addressId,day:c.day,service:c.service,quantity:c.quantity,reason:c.reason.trim(),personName:person.name,addressName:address.name};
 return {sql:"INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json,created_at) SELECT ?,?,?,'tabelis.manualWork','tabelis_manual',?,?,? WHERE "+auth+" AND "+latest+" IS ? AND EXISTS(SELECT 1 FROM sa_people p WHERE p.organization_id=? AND p.id=? AND p.deleted_at IS NULL AND json_extract(p.data_json,'$.role')='darbuotojas') AND EXISTS(SELECT 1 FROM sa_addresses d WHERE d.organization_id=? AND d.id=? AND d.deleted_at IS NULL AND json_extract(d.data_json,'$.type') IN (?,'abu')) RETURNING id",args:[ctx.id,ctx.org,ctx.actor,c.month,JSON.stringify(data),stamp,ctx.sessionHash,ctx.org,ctx.actor,ctx.org,c.month,c.personId,c.addressId,c.day,c.service,c.expectedId,ctx.org,c.personId,ctx.org,c.addressId,c.service]};
}
