// Isolated migration lifecycle rehearsal. No provider calls; not a migration authorization.
import {createHash} from 'node:crypto';
import {fenceInstallSql,FENCE_EPOCH} from './mailbox-fence-prototype.mjs';
export const APP_TABLES=Object.freeze('sa_account_access_templates sa_account_directory sa_account_lifecycle_events sa_account_tokens sa_activity_log sa_ad_push_deliveries sa_ad_reminder_events sa_ad_reminders sa_address_account_access sa_address_assignments sa_addresses sa_inspections sa_job_account_assignments sa_jobs sa_login_rate_limits sa_memberships sa_message_reminders sa_message_sender_hidden sa_message_thread_replies sa_notifications sa_organizations sa_people sa_person_accounts sa_photo_gps_proofs sa_photo_metadata sa_photo_upload_intents sa_push_outbox sa_push_subscriptions sa_recruitment_links sa_schedule_occurrences sa_schedule_rules sa_schema_versions sa_sessions sa_staff_message_purge_audit sa_staff_message_receipts sa_staff_messages sa_user_permissions sa_users sa_v4_media_uploads sa_v4_media_write_leases sa_work_schedules'.split(' '));
export const MAILBOX_TABLES=Object.freeze('sa_message_reminders sa_message_sender_hidden sa_message_thread_replies sa_notifications sa_push_outbox sa_staff_message_purge_audit sa_staff_message_receipts sa_staff_messages'.split(' '));
const STATE='sa_mailbox_fence_state',PERMIT='sa_mailbox_fence_permit',verbs=['INSERT','UPDATE','DELETE'];
const fail=code=>{throw Error(code)};
const norm=sql=>String(sql).trim().replace(/;$/,'').replace(/\s+/g,' ');
const sorted=a=>[...a].sort();
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const name=(t,op)=>`sa_mf_${t.slice(3)}_${op.toLowerCase()}`;
const generated=fenceInstallSql(APP_TABLES);
const byName=new Map(generated.filter(s=>/^CREATE (?:TABLE|TRIGGER) /.test(s)).map(s=>[s.split(' ')[2].split('(')[0],norm(s)]));
const definitions=phase=>new Map([...byName].filter(([n])=>phase!=='open'||!n.startsWith('sa_mf_')||MAILBOX_TABLES.some(t=>verbs.some(op=>name(t,op)===n))));
const versions=n=>Array.from({length:n},(_,i)=>String(i+1).padStart(4,'0'));
export const BEFORE_VERSIONS=Object.freeze(versions(11)), AFTER_VERSIONS=Object.freeze(versions(12));
export function inspectFenceSnapshot({objects,versionRows,stateRows,permitRows},phase){
 if(!['frozen-before','frozen-after','open'].includes(phase))fail('FENCE_PHASE_INVALID');
 if(!Array.isArray(objects)||!Array.isArray(versionRows)||!Array.isArray(stateRows)||!Array.isArray(permitRows))fail('FENCE_SNAPSHOT_INVALID');
 const tableNames=objects.filter(o=>o.type==='table'&&!o.name.startsWith('sqlite_')&&o.name!=='_cf_KV').map(o=>o.name);
 if(!equal(sorted(tableNames),sorted([...APP_TABLES,STATE,PERMIT])))fail('FENCE_TABLE_INVENTORY_MISMATCH');
 const actual=objects.filter(o=>[STATE,PERMIT].includes(o.name)||o.name.startsWith('sa_mf_')||o.name.startsWith('sa_mailbox_fence_'));
 const expected=definitions(phase);
 if(actual.length!==expected.size||new Set(actual.map(o=>o.name)).size!==actual.length)fail('FENCE_OBJECT_COUNT_MISMATCH');
 for(const o of actual)if(!expected.has(o.name)||norm(o.sql)!==expected.get(o.name)||o.type!==([STATE,PERMIT].includes(o.name)?'table':'trigger'))fail('FENCE_DEFINITION_MISMATCH');
 if(stateRows.length!==1||stateRows[0].id!==1||stateRows[0].epoch!==FENCE_EPOCH||stateRows[0].phase!==(phase==='open'?'open':'frozen'))fail('FENCE_STATE_MISMATCH');
 if(permitRows.length)fail('FENCE_PERMIT_NOT_EMPTY');
 if(!equal(sorted(versionRows.map(r=>r.version)),phase==='frozen-before'?BEFORE_VERSIONS:AFTER_VERSIONS))fail('FENCE_VERSION_MISMATCH');
 return {phase,tableCount:tableNames.length-2,verifiedFenceTriggers:expected.size-2,permitEmpty:true};
}
// Caller must use the existing independently verified full schema/data/backup controller.
// This fixed SQL list is for rehearsal only. Never accept caller-supplied table names.
export function freezeStatements(tableNames,versionRows){
 if(!Array.isArray(tableNames)||!equal(sorted(tableNames),sorted(APP_TABLES))||!Array.isArray(versionRows)||!equal(sorted(versionRows.map(r=>r.version)),BEFORE_VERSIONS))fail('FENCE_PRIOR_INVENTORY_MISMATCH');
 return [...generated];
}
// Exact reviewed 0012 SQL bytes; preserve statement boundaries.
// This accepts the checked-in migration text, never an arbitrary user query.
export const MIGRATION_SHA256='7caa4687d55303bbef58a17f2d138713c572626a9d60d2da785f8a9e15b3ebbd';
export function validateMigrationText(sql){
 if(typeof sql!=='string')fail('FENCE_MIGRATION_INVALID');
 if(createHash('sha256').update(sql).digest('hex')!==MIGRATION_SHA256)fail('FENCE_MIGRATION_DIGEST_MISMATCH');
 return sql;
}
export function migrationRehearsalSql(snapshot,sql){
 inspectFenceSnapshot(snapshot,'frozen-before');validateMigrationText(sql);
 const marker=name('sa_schema_versions','INSERT');
 const restore=generated.find(s=>s.startsWith('CREATE TRIGGER '+marker+' '));
 if(!restore)fail('FENCE_MARKER_TRIGGER_MISSING');
 // Drop and restore the marker guard only inside the same atomic migration transaction.
 return {before:[`DROP TRIGGER ${marker}`],migration:sql,after:[restore]};
}
export function openStatements(snapshot){
 inspectFenceSnapshot(snapshot,'frozen-after');
 const q=APP_TABLES.filter(t=>!MAILBOX_TABLES.includes(t)).flatMap(t=>verbs.map(op=>`DROP TRIGGER ${name(t,op)}`));
 q.push(`UPDATE ${STATE} SET phase='open' WHERE id=1 AND phase='frozen' AND epoch='${FENCE_EPOCH}'`);
 return q;
}
// Before 0012 only: remove the temporary fence on a failed or cancelled rehearsal.
// After 0012, an old unfenced build is NOT a valid functional rollback.
export function cancelBeforeMigrationStatements(snapshot){
 inspectFenceSnapshot(snapshot,'frozen-before');
 return [...APP_TABLES.flatMap(t=>verbs.map(op=>`DROP TRIGGER ${name(t,op)}`)), 'DROP TRIGGER sa_mailbox_fence_permit_open',`DROP TABLE ${PERMIT}`,`DROP TABLE ${STATE}`];
}
