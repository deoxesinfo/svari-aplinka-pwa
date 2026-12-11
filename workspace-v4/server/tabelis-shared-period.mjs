import {tabelisActorClause} from "./route-permissions.mjs";
import {monthDays} from "../src/lib/tabelis-report.mjs";
import {validViewStart} from "../src/lib/tabelis-view-period.mjs";
const scope="organization_id=? AND subject_type='tabelis_view_period' AND action='tabelis.period.set' AND subject_id=?";
const uuid=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
export function validPeriodCommand(c,today){
 if(!c||Object.keys(c).sort().join(",")!=="action,confirmed,month,previousId,start"||c.action!=="setViewPeriod"||c.confirmed!==true||typeof today!=="string"||c.month!==today.slice(0,7)||c.previousId!==null&&!uuid(c.previousId))return false;
 try{return c.start===null||validViewStart(monthDays(c.month),c.start,today)===c.start;}catch{return false;}
}
export function sharedPeriodQuery({org,month,actor,sessionHash,accessSQL,staff=false}){
 return {sql:"SELECT l.id,l.details_json,l.created_at FROM sa_activity_log l WHERE l."+scope+" AND EXISTS(SELECT 1 FROM ("+accessSQL+") a WHERE a.organizationId=l.organization_id AND a.userId=? AND "+tabelisActorClause(staff)+") ORDER BY l.created_at DESC,l.id DESC LIMIT 1",args:[org,month,sessionHash,actor]};
}
export function parseSharedPeriod(row,month,today){
 if(!row)return {id:null,start:null};
 const value=JSON.parse(row.details_json);
 if(!uuid(row.id)||!Number.isFinite(Date.parse(row.created_at))||!value||Object.keys(value).join(",")!=="start"||value.start!==null&&validViewStart(monthDays(month),value.start,today)!==value.start)throw Error("TABELIS_PERIOD_INVALID");
 return {id:row.id,start:value.start};
}
// Same authenticated organization, existing edit rights, and the same eligible director title as
// staff-access. No session issuance, permission mutation, report/history edit or delete.
export function sharedPeriodStatement({org,actor,sessionHash,accessSQL,staff,command,today,id,now}){
 if(!validPeriodCommand(command,today)||!uuid(id)||!Number.isFinite(Date.parse(now)))throw Error("TABELIS_PERIOD_INVALID");
 const director="(a.role='manager' AND EXISTS(SELECT 1 FROM sa_person_accounts pa JOIN sa_people p ON p.organization_id=pa.organization_id AND p.id=pa.person_id WHERE pa.organization_id=a.organizationId AND pa.user_id=a.userId AND p.deleted_at IS NULL AND p.status IN ('aktyvus','atostogos') AND json_extract(p.data_json,'$.role')='vadybininkas' AND lower(replace(trim(json_extract(p.data_json,'$.positionTitle')),'Ė','ė')) IN ('direktorė','direktorius')))";
 const auth="EXISTS(SELECT 1 FROM ("+accessSQL+") a WHERE a.organizationId=? AND a.userId=? AND "+tabelisActorClause(staff,"edit")+" AND "+(staff?director:"a.role='admin'")+")";
 const latest="(SELECT id FROM sa_activity_log WHERE "+scope+" ORDER BY created_at DESC,id DESC LIMIT 1)";
 return {sql:"INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json,created_at) SELECT ?,?,?,'tabelis.period.set','tabelis_view_period',?,?,? WHERE "+auth+" AND "+latest+" IS ? AND NOT EXISTS(SELECT 1 FROM sa_activity_log WHERE organization_id=? AND subject_type='tabelis' AND action='tabelis.confirm' AND subject_id=?) RETURNING id",args:[id,org,actor,command.month,JSON.stringify({start:command.start}),now,sessionHash,org,actor,org,command.month,command.previousId,org,command.month]};
}
