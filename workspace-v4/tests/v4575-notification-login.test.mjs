import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {notificationRoute,loginRedirectForNotification,notificationWorkspaceAfterLogin} from "../src/lib/notification-navigation.mjs";
const id="12345678-1234-4234-8234-123456789012";
test("all supported notification destinations survive the login fragment",()=>{
 for(const route of ["/paskyra","/darbuotojai?skelbimai=1&skelbimas="+id,"/pranesimai?tab=gauti&message="+id,"/pranesimai?tab=issiusti&message="+id+"&receipt="+id,"/inventorius/automobiliai?itemId="+id,"/inventorius/irankiai","/inventorius/priemones","/darbai/"+id]){
  const path="/workspace/#"+route,login=loginRedirectForNotification("#"+route);
  assert.equal(notificationRoute(path),route);assert.ok(login.startsWith("/#notification="));assert.equal(notificationWorkspaceAfterLogin(login.slice(1)),path);
 }
});
test("reject arbitrary, malformed, duplicate and unrelated redirects; no activation token crossover",()=>{
 for(const route of ["//evil.invalid","/nustatymai","/paskyra?token=x","/darbai/bad","/darbuotojai?skelbimai=1&skelbimas="+id+"&skelbimas="+id])assert.equal(loginRedirectForNotification("#"+route),"/");
 for(const hash of ["","#token=abc","#notification=https://evil.invalid","#notification=%2F%2Fevil.invalid","#notification=%2Fworkspace%2F%23%2Fpaskyra&notification=x","#notification=%2Fworkspace%2F%23%2Fpaskyra&token=x","#notification="+"a".repeat(1001)])assert.equal(notificationWorkspaceAfterLogin(hash),null);
});
test("auth gate preserves known destination but explicit logout keeps normal root and no grants change",()=>{
 const r=readFileSync(new URL("../src/lib/workspace.tsx",import.meta.url),"utf8"),c=readFileSync(new URL("../src/lib/core-data.tsx",import.meta.url),"utf8"),app=readFileSync(new URL("../src/components/app/AppShell.tsx",import.meta.url),"utf8");
 const initial=r.slice(r.indexOf("void(async()=>"),r.indexOf("// Recheck the same signed-in staff identity"));
 const poll=r.slice(r.indexOf("const check=async()=>"),r.indexOf("const timer=setInterval"));
 // Both initial login responses and the coalesced periodic eligibility response
 // remain independently fail-closed; do not require a redundant HTTP request.
 assert.match(initial,/if\(r.status===401\)\{location.replace\(loginRedirectForNotification\(location.hash\)\);return;\}/);
 assert.match(initial,/if\(staff.status===401\)\{location.replace\(loginRedirectForNotification\(location.hash\)\);return;\}/);
 assert.match(poll,/request\("\/api\/workspace\/staff-access\?session=1"\)/);
 assert.match(poll,/if\(staff.status===401\)\{clearSAAccess\(\);setSession\(null\);location.replace\(loginRedirectForNotification\(location.hash\)\);return;\}/);
 assert.equal((poll.match(/await request\(/g)||[]).length,1);
 assert.match(c,/location.replace\(loginRedirectForNotification\(location.hash\)\)/);
 assert.match(r.slice(r.indexOf("async function logout")),/location.replace\("\/"\)/);assert.match(app,/routeAudience\(session,path\)==="denied"/);
});

test("photo API expiry preserves an allowlisted notification route without changing logout",()=>{const s=readFileSync(new URL("../src/components/app/JobPhotoGallery.tsx",import.meta.url),"utf8");assert.match(s,/if\(r.status===401\)\{location.replace\(loginRedirectForNotification\(location.hash\)\)/);});
