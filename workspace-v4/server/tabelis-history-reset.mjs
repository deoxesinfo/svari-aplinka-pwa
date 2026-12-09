import {tabelisActorClause} from "./route-permissions.mjs";
// Read the latest display cutoff per person; each explicit clear has one small audit receipt, no copied history.
export function historyCutoffsQuery(org,actor,sessionHash,accessSQL,staff=false){
 return {sql:"SELECT l.subject_id AS personId,max(l.created_at) AS cutoff FROM sa_activity_log l WHERE l.organization_id=? AND l.subject_type='person' AND l.action='tabelis.history.clear' AND EXISTS(SELECT 1 FROM ("+accessSQL+") a WHERE a.organizationId=l.organization_id AND a.userId=? AND "+tabelisActorClause(staff)+") GROUP BY l.subject_id LIMIT 2001",args:[org,sessionHash,actor]};
}
export function clearHistoryStatement({org,actor,sessionHash,accessSQL,personId,id,now}){
 return {sql:"INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json,created_at) SELECT ?,?,?,'tabelis.history.clear','person',?,'{}',? WHERE EXISTS(SELECT 1 FROM sa_people p WHERE p.organization_id=? AND p.id=?) AND EXISTS(SELECT 1 FROM ("+accessSQL+") a WHERE a.organizationId=? AND a.userId=? AND a.role='admin') RETURNING id",args:[id,org,actor,personId,now,org,personId,sessionHash,org,actor]};
}
