// No physical deletes: preserve historical foreign keys. Only a verified admin audit can change lifecycle.
export const lifecycleGuard="NOT EXISTS(SELECT 1 FROM sa_person_accounts pa LEFT JOIN sa_memberships m ON m.organization_id=pa.organization_id AND m.user_id=pa.user_id LEFT JOIN sa_users u ON u.id=pa.user_id LEFT JOIN sa_account_directory d ON d.organization_id=pa.organization_id AND d.user_id=pa.user_id WHERE pa.organization_id=p.organization_id AND pa.person_id=p.id AND (m.user_id IS NULL OR m.role NOT IN('worker','manager') OR u.id IS NULL OR d.user_id IS NULL OR d.email<>u.email COLLATE NOCASE OR (SELECT COUNT(*) FROM sa_memberships allm WHERE allm.user_id=pa.user_id)<>1))";
export function personLifecycleStatements(mode,{org,person,actor,now,auditId}){
 if(!["archive","purge"].includes(mode))return [];
 const purge=mode==="purge",audit="EXISTS(SELECT 1 FROM sa_activity_log a WHERE a.id=? AND a.organization_id=? AND a.actor_id=? AND a.subject_type='person' AND a.subject_id=? AND a.action=?)";
 const aa=[auditId,org,actor,person,purge?"person.purge":"person.lifecycle.archive"];
 const users="(SELECT pa.user_id FROM sa_person_accounts pa JOIN sa_memberships m ON m.organization_id=pa.organization_id AND m.user_id=pa.user_id WHERE pa.organization_id=? AND pa.person_id=? AND m.role IN('worker','manager'))";
 const scoped=[org,person,...aa],s=[];
 const add=(sql,args)=>{if((sql.match(/\?/g)||[]).length!==args.length)throw Error("PERSON_LIFECYCLE_SQL_INVALID");s.push({sql,args});};
 add("UPDATE sa_users SET suspended_at=COALESCE(suspended_at,?)"+(purge?",deleted_at=COALESCE(deleted_at,?),email='removed-'||id||'@sa.invalid',password_hash=NULL,password_algorithm=NULL":"")+" WHERE id IN "+users+" AND "+audit+(purge?"":" AND deleted_at IS NULL"),[now,...(purge?[now]:[]),...scoped]);
 add("UPDATE sa_memberships SET active=0 WHERE organization_id=? AND user_id IN "+users+" AND "+audit,[org,...scoped]);
 add("UPDATE sa_account_directory SET suspended_at=COALESCE(suspended_at,?),state_changed_by=?"+(purge?",deleted_at=COALESCE(deleted_at,?),email='removed-'||user_id||'@sa.invalid'":"")+" WHERE organization_id=? AND user_id IN "+users+" AND "+audit,[now,actor,...(purge?[now]:[]),org,...scoped]);
 add("UPDATE sa_sessions SET revoked_at=? WHERE revoked_at IS NULL AND user_id IN "+users+" AND "+audit,[now,...scoped]);
 add("UPDATE sa_account_tokens SET used_at=? WHERE organization_id=? AND used_at IS NULL AND user_id IN "+users+" AND "+audit,[now,org,...scoped]);
 add("UPDATE sa_push_subscriptions SET revoked_at=? WHERE organization_id=? AND revoked_at IS NULL AND user_id IN "+users+" AND "+audit,[now,org,...scoped]);
 add("INSERT INTO sa_account_lifecycle_events(id,organization_id,subject_user_id,actor_user_id,event_type,details_json) SELECT ?,pa.organization_id,pa.user_id,?,?,json_object('personId',pa.person_id) FROM sa_person_accounts pa JOIN sa_memberships m ON m.organization_id=pa.organization_id AND m.user_id=pa.user_id WHERE pa.organization_id=? AND pa.person_id=? AND m.role IN('worker','manager') AND "+audit,[auditId,actor,purge?"person_purged":"person_archived",org,person,...aa]);
 if(purge)add("DELETE FROM sa_person_accounts WHERE organization_id=? AND person_id=? AND "+audit,scoped);
 return s;
}
