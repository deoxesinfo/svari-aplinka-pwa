import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("shared page loading stays in layout flow and cannot lift the footer above pending content",()=>{
 const css=read("src/styles.css");
 const rules=[...css.matchAll(/main \.sa-page-loading\s*\{([^}]+)\}/g)].map(m=>m[1]);
 assert.ok(rules.length>=1);
 assert.ok(rules.some(r=>r.includes("position:relative")));
 assert.ok(rules.every(r=>!/(position\s*:\s*(absolute|fixed)|min-height\s*:\s*0(?:;|$)|inset\s*:)/.test(r)));
 const router=read("src/main.tsx");
 assert.ok(router.includes('return path==="/"?<>{page}<SecurityBadges/></>:page;'));
 assert.ok(read("src/components/app/LoadingIndicator.tsx").includes('compact?'));
});
