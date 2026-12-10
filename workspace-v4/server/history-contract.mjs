// Strict bounded filters. Date boundaries use UTC, as in the original history page.
export function historyQuery(params,sessionHash,accessSQL,role="admin"){
 if(!params||!Array.isArray(params)||params.length!==3||params.map(x=>x[0]).sort().join(",")!=="from,page,to"||!(/^[a-f0-9]{64}$/).test(sessionHash)||typeof accessSQL!=="string")throw Error("HISTORY_QUERY_INVALID");
 const q=Object.fromEntries(params),date=s=>s===""||(/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+"T00:00:00Z"))&&new Date(s+"T00:00:00Z").toISOString().slice(0,10)===s);
 if(!date(q.from)||!date(q.to)||q.from&&q.to&&q.from>q.to||!/^\d{1,4}$/.test(q.page)||Number(q.page)>999)throw Error("HISTORY_QUERY_INVALID");
 if(!["admin","manager","worker"].includes(role))throw Error("HISTORY_QUERY_INVALID");
 const where=[],args=[sessionHash];
 if(q.from){where.push("a.created_at>=?");args.push(q.from+"T00:00:00.000Z");}
 if(q.to){where.push("a.created_at<?");args.push(new Date(Date.parse(q.to+"T00:00:00Z")+86400000).toISOString());}
 args.push(Number(q.page)*100);
 const staff=role!=="admin",gate=staff?"actor.role IN('worker','manager') AND json_extract(actor.permissions_json,'$.history') IN('view','edit') AND EXISTS(SELECT 1 FROM sa_person_accounts pa JOIN sa_people p ON p.organization_id=pa.organization_id AND p.id=pa.person_id WHERE pa.organization_id=actor.organizationId AND pa.user_id=actor.userId AND p.deleted_at IS NULL AND p.status IN('aktyvus','atostogos') AND json_extract(p.data_json,'$.role')=CASE actor.role WHEN 'worker' THEN 'darbuotojas' ELSE 'vadybininkas' END) AND ((a.subject_type='job' AND json_extract(actor.permissions_json,'$.jobs') IN('view','edit')) OR (a.subject_type='address' AND json_extract(actor.permissions_json,'$.addresses') IN('view','edit')) OR (a.subject_type='person' AND json_extract(actor.permissions_json,'$.people') IN('view','edit')))":"actor.role='admin'";
 return {sql:"SELECT a.id,a.subject_type,a.action,a.created_at,"+(staff?"NULL AS actor_id":"a.actor_id")+",a.subject_id FROM ("+accessSQL+") actor JOIN sa_activity_log a ON a.organization_id=actor.organizationId WHERE "+gate+(where.length?" AND "+where.join(" AND "):"")+" ORDER BY a.created_at DESC,a.id DESC LIMIT 101 OFFSET ?",args};
}
export function historyEvent(row){
 if(!row||typeof row.id!=="string"||typeof row.action!=="string"||typeof row.subject_type!=="string"||typeof row.created_at!=="string")throw Error("HISTORY_INVALID");
 const types={address:"sa_addresses",job:"sa_jobs",person:"sa_people",recruitment:"sa_recruitment_links",recruitment_link:"sa_recruitment_links"};
 const actions={create:"insert",update:"update",delete:"delete",archive:"Archyvuota",restore:"Atkurta",restoreDeleted:"Atkurta",inspection:"Patikrinimas",comment:"Komentaras"};
 const act=row.action.split(".").at(-1);
 return {id:row.id,entity_type:types[row.subject_type]||row.subject_type,event_type:actions[act]||row.action,created_at:row.created_at,actor_user_id:row.actor_id??null,entity_id:row.subject_id??null};
}
