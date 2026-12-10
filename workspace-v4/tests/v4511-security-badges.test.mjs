import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
const badge=read("../src/components/app/SecurityBadges.tsx");
const router=read("../src/main.tsx");
test("V4.5.11 security footer makes only the two verified informational claims",()=>{
 assert.match(badge,/>SSL Secured</);
 assert.match(badge,/>Cloudflare Protected</);
 assert.match(badge,/>Šifruotas ryšys</);
 assert.match(badge,/>Svetainės apsauga</);
 assert.doesNotMatch(badge,/Cloudflare WAF|100%|Fully Secured/);
 assert.equal((badge.match(/<svg /g)||[]).length,2);
});
test("security footer is confined to the authorized overview route after page content",()=>{
 assert.equal((router.match(/<SecurityBadges\/>/g)||[]).length,1);
 assert.ok(router.includes('return path==="/"?<>{page}<SecurityBadges/></>:page;'));
 assert.ok(router.includes('const audience=routeAudience(session,path);'));
 assert.ok(router.includes('if(audience==="admin"||audience==="account"||audience==="staff"||audience==="shared")'));
 const policy=read("../src/lib/staff-release-contract.mjs");assert.ok(policy.includes('if(path==="/tabelis")'));assert.ok(policy.includes('if(path.startsWith("/inventorius/"))'));assert.ok(!policy.includes('return "shared";'));
 assert.ok(router.includes('audience==="staff"&&path!=="/pranesimai"?<StaffRoute/>:<AdminPage/>'));
 assert.ok(router.includes('return <p role="alert">Prieiga nesuteikta.</p>'));
});
test("SSL badge is HTTPS and Cloudflare Pages project scoped, with no network or data writes",()=>{
 assert.ok(badge.includes('location.protocol!=="https:"'));
 assert.ok(badge.includes('location.hostname==="svari-aplinka-pwa.pages.dev"'));
 assert.ok(badge.includes('location.hostname.endsWith(".svari-aplinka-pwa.pages.dev")'));
 assert.doesNotMatch(badge,/fetch\(|XMLHttpRequest|localStorage|sessionStorage|useEffect|setInterval|setTimeout/);
});
test("compact footer wraps on narrow screens and retains agreed accessible SVG artwork",()=>{
 assert.match(badge,/grid-cols-1/);
 assert.match(badge,/min-\[540px\]:grid-cols-2/);
 assert.match(badge,/max-w-\[720px\]/);
 assert.match(badge,/min-w-0/);
 assert.match(badge,/break-words/);
 assert.match(badge,/aria-label="Saugumo informacija"/);
 assert.equal((badge.match(/aria-hidden="true"/g)||[]).length,2);
 assert.match(badge,/M15 21v-7a9 9 0 0 1 18 0v7M24 30v5/);
 assert.match(badge,/M24 4 41 11v13c0 10-7 17-17 21C14 41 7 34 7 24V11Z/);
 assert.match(read("../src/lib/release-version.ts"),/SA_RELEASE_VERSION=RELEASE_NOTICE\.version/);
 assert.match(read("../src/lib/release-notice.mjs"),/"version":\s*"V4\.5\.34"/);
});
