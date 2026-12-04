import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {pushDeliveryLabel,isExpiredPushCode,formatPushDiagnostic} from "../src/lib/push-diagnostics.mjs";
test("partial acceptance is visibly distinct and 404/410 suggest recovery",()=>{
 const labels={sent:"accepted",failed:"failed"};
 assert.equal(pushDeliveryLabel("sent",null,labels),"accepted");
 assert.match(pushDeliveryLabel("sent","PUSH_HTTP_410",labels),/Dalinis/);
 assert.equal(pushDeliveryLabel("failed","PUSH_HTTP_404",labels),"failed");
 for(const code of ["PUSH_HTTP_404","PUSH_HTTP_410"]) {assert.equal(isExpiredPushCode(code),true);assert.match(formatPushDiagnostic(code,true),/Atkurti pranešimus/);}
 for(const code of ["PUSH_HTTP_403","PUSH_HTTP_429","PUSH_TIMEOUT",null])assert.equal(isExpiredPushCode(code),false);
});
test("test dispatch retires exact invalid subscription and recovery remains explicit",()=>{
 const source=path=>readFileSync(new URL(path,import.meta.url),"utf8");
 const server=source("../server/push-devices.ts"),ui=source("../src/components/app/PushDeviceSettings.tsx");
 assert.ok(server.includes("if(gone){const retired="));
 assert.ok(server.includes("AND endpoint=? AND p256dh=? AND auth_secret=? AND revoked_at IS NULL"));
 assert.ok(server.includes("sameOriginPost(r)"));assert.ok(server.includes("CURRENT_ACCESS_SQL"));
 assert.ok(ui.includes("if(gone){setNeedsRepair(true);await reload();}"));
 assert.ok(ui.includes("Atkurti pranešimus"));
 assert.ok(ui.includes('onClick={()=>void toggle(true)}'));
 assert.ok(ui.includes('document.addEventListener("visibilitychange",refresh)'));
 assert.ok(ui.includes('Notification.permission!=="granted"'));
 assert.ok(ui.includes('action:"subscribe"'));
 for(const p of ["../src/routes/messages-candidate.tsx","../src/components/app/MessageThread.tsx"])assert.ok(source(p).includes("pushDeliveryLabel("));
});
