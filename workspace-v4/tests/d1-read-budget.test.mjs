import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {createReadCadence,UNREAD_POLL_MS,ACCESS_POLL_MS,READ_TRIGGER_DEDUP_MS,mutationReadScope} from "../src/lib/d1-read-budget.mjs";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
test("coalesce periodic and focus reads without extending freshness interval",()=>{
 for(const period of [UNREAD_POLL_MS,ACCESS_POLL_MS]){
 const c=createReadCadence(period);assert.equal(c.start(1000),true);assert.equal(c.start(1000),false);assert.equal(c.start(1001),false);assert.equal(c.start(1000+period-1),false);assert.equal(c.start(1000+period),true);assert.equal(c.start(1001+period,true),true);assert.equal(c.start(1002+period),false);}
});
test("only proven independent writes use scoped readback",()=>{
 assert.deepEqual(mutationReadScope("recruitmentLinks","create"),["recruitmentLinks"]);
 for(const kind of ["people","jobs","addresses","schedules","unknown"])assert.equal(mutationReadScope(kind,"update"),null);
 assert.equal(mutationReadScope("recruitmentLinks","unknown"),null);
});
test("hot path fingerprints match exact legacy SQL",()=>{
 const hash=s=>createHash("sha256").update(s).digest("hex");
 assert.equal(hash("SELECT name FROM sqlite_master WHERE type='table' AND name='sa_user_route_permissions'"),"e8231271cd232d1538c7c435cd0d14448ca1354f016384faa8cabaccdd41f398");
 const col="(SELECT count(*) FROM pragma_table_info('sa_staff_messages') WHERE name='response_mode')";
 const schema=col+"=1 AND (SELECT count(*) FROM pragma_table_info('sa_staff_messages') WHERE name='response_mode' AND upper(type)='TEXT' AND \"notnull\"=1 AND dflt_value=quote('agreement'))=1 AND (SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name='sa_quick_answer_sender_gc' AND tbl_name='sa_message_sender_hidden')=1";
 assert.equal(hash("SELECT (SELECT count(*) FROM sa_schema_versions WHERE version='0014') AS marker,("+schema+") AS valid,"+col+" AS present,(SELECT count(*) FROM sqlite_master WHERE name='sa_quick_answer_sender_gc') AS gc"),"5b04c000f2ce47a328354227e5c2db5a3df70e760f9b249f044a14a16918f272");
});
test("session direct route grant read is fail-closed and not schema-cached",()=>{
 const s=read("../../server/sa-v3-current-access.ts");assert.doesNotMatch(s,/routePermissionsReady/);assert.match(s,/readRoutePermissions\(ctx.env.SA_DB,row.organizationId,row.userId\)/);assert.match(s,/routePermissions=\{tabelis:"none"\}/);assert.match(s,/WHERE s.session_token_hash=\?/);assert.match(s,/s.revoked_at IS NULL/);
});
test("unread count skips quick reply schema scan; every other message path retains strict gate",()=>{
 const s=read("../server/messages.ts");const count=s.indexOf('if(q.action==="unread_count")'),gate=s.indexOf("const quick=await quickReplyReady(db)");assert.ok(count>0&&gate>count);assert.ok(s.indexOf("return ok({count,incoming,sent})",count)<gate);assert.ok(s.indexOf('if(q.action==="recipients")')>gate);assert.match(s,/staffEligibilityFromAccess/);assert.match(s,/CURRENT_ACCESS_SQL/);
});
test("existing permission and notification cadence, no persistent data cache",()=>{
 const s=read("../src/lib/workspace.tsx"),u=read("../src/components/app/UnreadMessages.tsx");assert.equal(ACCESS_POLL_MS,30000);assert.equal(UNREAD_POLL_MS,15000);assert.match(s,/ACCESS_POLL_MS/);assert.match(u,/sa-message-updated/);assert.match(u,/sa-notification-open/);assert.doesNotMatch(s+u,/localStorage|indexedDB|sessionStorage/);
});
test("focus coalescing never shifts the normal polling deadlines by a full period",()=>{
 for(const period of [UNREAD_POLL_MS,ACCESS_POLL_MS]){
  const c=createReadCadence(READ_TRIGGER_DEDUP_MS);
  assert.equal(c.start(0),true);assert.equal(c.start(period-2000),true);assert.equal(c.start(period-1999),false);assert.equal(c.start(period),true);assert.equal(c.start(period*2),true);
 }
});
test("exact performance Preview branch, no wildcard build allowlist",()=>{const s=read("../../scripts/build-workspace.mjs");assert.match(s,/"feat\/sa-d1-smart-performance-v1"/);assert.match(s,/WORKSPACE_PREVIEW_BRANCH_REQUIRED/);assert.match(s,/branches\.has\(process\.env\.CF_PAGES_BRANCH\)/);});
