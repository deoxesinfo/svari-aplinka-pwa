import {hasInventoryRights,inventoryRights} from "../src/lib/inventory-permissions.mjs";
export const ACCOUNT_SELECT="SELECT u.id AS user_id,u.email,u.display_name,u.created_at,u.suspended_at AS user_suspended_at,u.deleted_at AS user_deleted_at,(u.password_hash IS NOT NULL) AS password_set,m.role,m.active,d.invited_at,d.suspended_at,d.deleted_at,d.activation_required,d.activation_completed_at,(SELECT MAX(t.expires_at) FROM sa_account_tokens t WHERE t.organization_id=m.organization_id AND t.user_id=m.user_id AND t.purpose='invite' AND t.used_at IS NULL) AS invitation_expires_at,pa.person_id,COALESCE((SELECT e.id FROM sa_account_lifecycle_events e WHERE e.organization_id=m.organization_id AND e.subject_user_id=m.user_id ORDER BY e.rowid DESC LIMIT 1),'') AS revision,COALESCE((SELECT json_group_object(p.module,p.access) FROM sa_user_permissions p WHERE p.organization_id=m.organization_id AND p.user_id=m.user_id),'{}') AS permissions_json FROM sa_memberships m JOIN sa_users u ON u.id=m.user_id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=m.user_id AND d.email=u.email COLLATE NOCASE LEFT JOIN sa_person_accounts pa ON pa.organization_id=m.organization_id AND pa.user_id=m.user_id WHERE m.organization_id=?";
export function buildAccountBatch(p,sessionHash,accessSQL){
 if(!p||!["prepare","permissions","suspend","restore","delete","role_change"].includes(p.action))throw Error("ACCOUNT_PLAN_INVALID");
 const {org,actor,user,event,now,action}=p;
 const creating=action==="prepare",remove=action==="delete",legacy=remove&&p.expectedState==="deleted";
 const auth="EXISTS(SELECT 1 FROM ("+accessSQL+") a WHERE a.userId=? AND a.organizationId=? AND a.role='admin')";
 const audit="EXISTS(SELECT 1 FROM sa_activity_log a WHERE a.id=? AND a.organization_id=? AND a.actor_id=? AND a.subject_type='account' AND a.subject_id=?)",aa=[event,org,actor,user];
 const guards=[auth],args=[sessionHash,actor,org];
 if(creating){
  guards.push("NOT EXISTS(SELECT 1 FROM sa_users WHERE id=? OR email=? COLLATE NOCASE)","EXISTS(SELECT 1 FROM sa_people p WHERE p.organization_id=? AND p.id=? AND p.updated_at=? AND p.deleted_at IS NULL AND p.status=? AND json_extract(p.data_json,'$.role')=? AND NOT EXISTS(SELECT 1 FROM sa_person_accounts pa WHERE pa.organization_id=p.organization_id AND pa.person_id=p.id))");
  args.push(user,p.email,org,p.personId,p.personRevision,p.personStatus,p.personRole);
 }else{
  guards.push("EXISTS(SELECT 1 FROM sa_memberships m JOIN sa_users u ON u.id=m.user_id JOIN sa_account_directory d ON d.organization_id=m.organization_id AND d.user_id=m.user_id WHERE m.organization_id=? AND m.user_id=? AND m.user_id<>? AND m.role=? AND m.role IN('worker','manager') AND (SELECT count(*) FROM sa_memberships WHERE user_id=u.id)=1 AND d.email=u.email COLLATE NOCASE AND "+(legacy?"d.deleted_at IS NOT NULL AND u.deleted_at IS NOT NULL AND u.email<>('removed-'||u.id||'@sa.invalid')":"d.deleted_at IS NULL AND u.deleted_at IS NULL")+" AND COALESCE((SELECT e.id FROM sa_account_lifecycle_events e WHERE e.organization_id=m.organization_id AND e.subject_user_id=m.user_id ORDER BY e.rowid DESC LIMIT 1),'')=?"+(action==="restore"?" AND (m.active=0 OR d.suspended_at IS NOT NULL OR u.suspended_at IS NOT NULL) AND EXISTS(SELECT 1 FROM sa_person_accounts pa JOIN sa_people p ON p.organization_id=pa.organization_id AND p.id=pa.person_id WHERE pa.organization_id=m.organization_id AND pa.user_id=m.user_id AND p.deleted_at IS NULL AND p.status IN('aktyvus','atostogos') AND json_extract(p.data_json,'$.role')=CASE m.role WHEN 'worker' THEN 'darbuotojas' ELSE 'vadybininkas' END)":action==="suspend"?" AND m.active=1 AND d.suspended_at IS NULL AND u.suspended_at IS NULL":"")+")");
  args.push(org,user,actor,p.role,p.expectedRevision);
  if(action==="role_change"){
   if(!["worker","manager"].includes(p.nextRole)||!["darbuotojas","vadybininkas"].includes(p.personRole)||p.nextRole!==(p.personRole==="darbuotojas"?"worker":"manager"))throw Error("ACCOUNT_PLAN_INVALID");
   guards.push("EXISTS(SELECT 1 FROM sa_person_accounts pa JOIN sa_people p ON p.organization_id=pa.organization_id AND p.id=pa.person_id WHERE pa.organization_id=? AND pa.user_id=? AND p.id=? AND p.updated_at=? AND p.deleted_at IS NULL AND p.status IN('aktyvus','atostogos') AND json_extract(p.data_json,'$.role')=?)");args.push(org,user,p.personId,p.personRevision,p.previousPersonRole);
   // Never silently reclassify active work or its assignment relationships.
   if(p.nextRole!==p.role||p.personRole!==p.previousPersonRole){
    guards.push("NOT EXISTS(SELECT 1 FROM sa_jobs j LEFT JOIN sa_job_account_assignments a ON a.organization_id=j.organization_id AND a.job_id=j.id WHERE j.organization_id=? AND j.status='laukia' AND j.archived_at IS NULL AND j.deleted_at IS NULL AND (a.person_id=? OR a.user_id=? OR a.manager_user_id=? OR json_extract(j.data_json,'$.managerId')=?))","NOT EXISTS(SELECT 1 FROM sa_schedule_rules s WHERE s.organization_id=? AND s.person_id=? AND s.active=1)","NOT EXISTS(SELECT 1 FROM sa_address_assignments a JOIN sa_addresses d ON d.organization_id=a.organization_id AND d.id=a.address_id WHERE a.organization_id=? AND a.person_id=? AND d.archived_at IS NULL AND d.deleted_at IS NULL)","NOT EXISTS(SELECT 1 FROM sa_address_account_access a WHERE a.organization_id=? AND a.user_id=?)");
    args.push(org,p.personId,user,user,p.personId,org,p.personId,org,p.personId,org,user);
   }
  }
 }
 // The audit gate is checked by every subsequent statement. The batch is atomic on SQL errors.
 const b=[{kind:"audit",sql:"INSERT INTO sa_activity_log(id,organization_id,actor_id,action,subject_type,subject_id,details_json) SELECT ?,?,?,?,'account',?,'{}' WHERE "+guards.join(" AND "),args:[event,org,actor,"account."+action,user,...args]}];
 if(creating){
  b.push({kind:"user",sql:"INSERT INTO sa_users(id,email,display_name,password_hash,password_algorithm) SELECT ?,?,?,NULL,NULL WHERE "+audit,args:[user,p.email,p.name,...aa]});
  b.push({kind:"membership",sql:"INSERT INTO sa_memberships(organization_id,user_id,role,active) SELECT ?,?,?,1 WHERE "+audit,args:[org,user,p.role,...aa]});
  b.push({kind:"directory",sql:"INSERT INTO sa_account_directory(organization_id,user_id,email,display_name,invited_by,activation_required,activation_completed_at) SELECT ?,?,?,?,?,1,NULL WHERE "+audit,args:[org,user,p.email,p.name,actor,...aa]});
  b.push({kind:"personLink",sql:"INSERT INTO sa_person_accounts(organization_id,person_id,user_id) SELECT ?,?,? WHERE "+audit,args:[org,p.personId,user,...aa]});
  if(p.initialPermissions===true)b.push({kind:"permissions",sql:"INSERT INTO sa_user_permissions(organization_id,user_id,module,access,updated_at) SELECT ?,?,key,value,? FROM json_each(?) WHERE "+audit,args:[org,user,now,JSON.stringify(p.permissions),...aa]});
 }else if(action==="role_change"){
  b.push({kind:"personRole",sql:"UPDATE sa_people SET data_json=json_set(data_json,'$.role',?,'$.position',?,'$.positionTitle',?,'$.showPersonnelGroup',json('true')),updated_at=? WHERE organization_id=? AND id=? AND updated_at=? AND "+audit,args:[p.personRole,p.position,p.positionTitle,now,org,p.personId,p.personRevision,...aa]});
  b.push({kind:"membership",sql:"UPDATE sa_memberships SET role=? WHERE organization_id=? AND user_id=? AND role=? AND "+audit,args:[p.nextRole,org,user,p.role,...aa]});
  if(p.nextRole!==p.role)b.push({kind:"sessions",sql:"UPDATE sa_sessions SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL AND "+audit,args:[now,user,...aa]});
 }else if(action==="permissions"){
  b.push({kind:"permissions",sql:"INSERT INTO sa_user_permissions(organization_id,user_id,module,access,updated_at) SELECT ?,?,key,value,? FROM json_each(?) WHERE "+audit+" ON CONFLICT(organization_id,user_id,module) DO UPDATE SET access=excluded.access,updated_at=excluded.updated_at",args:[org,user,now,JSON.stringify(p.permissions),...aa]});
  if(p.preserveSessions!==true)b.push({kind:"sessions",sql:"UPDATE sa_sessions SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL AND "+audit,args:[now,user,...aa]});
 }else{
  const restore=action==="restore";
  b.push({kind:"user",sql:"UPDATE sa_users SET suspended_at=?,deleted_at=?"+(remove?",email='removed-'||id||'@sa.invalid',password_hash=NULL,password_algorithm=NULL":"")+" WHERE id=? AND "+audit,args:[restore?null:now,remove?now:null,user,...aa]});
  b.push({kind:"membership",sql:"UPDATE sa_memberships SET active=? WHERE organization_id=? AND user_id=? AND "+audit,args:[restore?1:0,org,user,...aa]});
  b.push({kind:"directory",sql:"UPDATE sa_account_directory SET suspended_at=?,deleted_at=?,state_changed_by=?"+(remove?",email='removed-'||user_id||'@sa.invalid'":"")+" WHERE organization_id=? AND user_id=? AND "+audit,args:[restore?null:now,remove?now:null,actor,org,user,...aa]});
  b.push({kind:"sessions",sql:"UPDATE sa_sessions SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL AND "+audit,args:[now,user,...aa]});
  b.push({kind:"tokens",sql:"UPDATE sa_account_tokens SET used_at=? WHERE organization_id=? AND user_id=? AND used_at IS NULL AND "+audit,args:[now,org,user,...aa]});
 }
 if(p.routePermissions&&(creating||action==="permissions"))b.push({kind:"routePermissions",sql:"INSERT INTO sa_user_route_permissions(organization_id,user_id,route_key,access,updated_at) SELECT ?,?,key,value,? FROM json_each(?) WHERE "+audit+" ON CONFLICT(organization_id,user_id,route_key) DO UPDATE SET access=excluded.access,updated_at=excluded.updated_at",args:[org,user,now,JSON.stringify({tabelis:p.routePermissions.tabelis??"none"}),...aa]});
 if(remove)b.push({kind:"push",sql:"UPDATE sa_push_subscriptions SET revoked_at=? WHERE organization_id=? AND user_id=? AND revoked_at IS NULL AND "+audit,args:[now,org,user,...aa]});
 const permissionSnapshot=action==="permissions"&&p.previousPermissions&&p.permissions,routeSnapshot=permissionSnapshot&&p.routePermissions&&p.previousRoutePermissions,roleSnapshot=action==="role_change",employeeSnapshot=!!p.routePermissions&&(creating||action==="permissions"),inventorySnapshot=employeeSnapshot&&hasInventoryRights(p.routePermissions);
 b.push({kind:"lifecycle",sql:"INSERT INTO sa_account_lifecycle_events(id,organization_id,subject_user_id,actor_user_id,event_type,details_json) SELECT ?,?,?,?,?,json_object('personId',(SELECT person_id FROM sa_person_accounts WHERE organization_id=? AND user_id=?)"+(permissionSnapshot?",'previousPermissions',json(?),'permissions',json(?)":"")+(routeSnapshot?",'previousRoutePermissions',json(?),'routePermissions',json(?)":"")+(employeeSnapshot?",'previousEmployeeTabelisAccess',?,'employeeTabelisAccess',?":"")+(inventorySnapshot?",'previousInventoryAccess',json(?),'inventoryAccess',json(?)":"")+(roleSnapshot?",'previousRole',?,'role',?,'previousPersonRole',?,'personRole',?":"")+") WHERE "+audit,args:[event,org,user,actor,"account_"+action,org,user,...(permissionSnapshot?[JSON.stringify(p.previousPermissions),JSON.stringify(p.permissions)]:[]),...(routeSnapshot?[JSON.stringify({tabelis:p.previousRoutePermissions.tabelis??"none"}),JSON.stringify({tabelis:p.routePermissions.tabelis??"none"})]:[]),...(employeeSnapshot?[p.previousRoutePermissions?.employeeTabelis??"none",p.routePermissions.employeeTabelis??"none"]:[]),...(inventorySnapshot?[JSON.stringify(inventoryRights(p.previousRoutePermissions)),JSON.stringify(inventoryRights(p.routePermissions))]:[]),...(roleSnapshot?[p.role,p.nextRole,p.previousPersonRole,p.personRole]:[]),...aa]});
 if(remove)b.push({kind:"detach",sql:"DELETE FROM sa_person_accounts WHERE organization_id=? AND user_id=? AND "+audit,args:[org,user,...aa]});
 b.push({kind:"readback",sql:ACCOUNT_SELECT+" AND m.user_id=? AND "+audit,args:[org,user,...aa]});
 if(b.length>10||b.some(s=>s.args.some(v=>v===undefined)||s.args.length>100||(s.sql.match(/\?/g)||[]).length!==s.args.length))throw Error("ACCOUNT_BATCH_INVALID");
 return b;
}
export function confirmAccountBatch(batch,out,action){
 if(!Array.isArray(out)||out.length!==batch.length||out.some(r=>r?.success!==true))throw Error("ACCOUNT_WRITE_UNCONFIRMED");
 const changes=(i)=>out[i]?.meta?.changes;
 if(changes(0)===0&&out.slice(1).every((r,i)=>batch[i+1].kind==="readback"?Array.isArray(r.results)&&r.results.length===0:r.meta?.changes===0))return {conflict:true};
 for(let i=0;i<batch.length-1;i++){
  const k=batch[i].kind,n=changes(i);
  if(k==="permissions"?n!==13:k==="routePermissions"?n!==1:["sessions","tokens","push","detach"].includes(k)?!Number.isSafeInteger(n)||n<0:n!==1)throw Error("ACCOUNT_WRITE_UNCONFIRMED");
 }
 const rows=out.at(-1).results;if(!Array.isArray(rows)||rows.length!==1)throw Error("ACCOUNT_WRITE_UNCONFIRMED");
 return {conflict:false,row:rows[0]};
}
