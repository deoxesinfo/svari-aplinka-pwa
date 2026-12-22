import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {RELEASE_NOTICE,RELEASE_HISTORY,RELEASE_ORDINAL,releaseOrdinal,knownReleaseVersion,pendingReleaseNotices,releaseChangelogAfter} from "../src/lib/release-notice.mjs";
test("V4.5.42 public release exists, ordered, acknowledged separately and synchronized with changelog",()=>{
 const v="V4.5.42";assert.equal(knownReleaseVersion(v),true);assert.equal(RELEASE_HISTORY.filter(x=>x.version===v).length,1);assert.ok(RELEASE_ORDINAL>=releaseOrdinal(v));assert.ok(RELEASE_HISTORY.every((n,i)=>i===0||releaseOrdinal(n.version)>releaseOrdinal(RELEASE_HISTORY[i-1].version)));assert.equal(pendingReleaseNotices(releaseOrdinal("V4.5.41"))[0].version,v);assert.equal(RELEASE_NOTICE.version,RELEASE_HISTORY.at(-1).version);
 const source=readFileSync(new URL("../src/lib/release-version.ts",import.meta.url),"utf8");assert.match(source,/SA_RELEASE_VERSION=RELEASE_NOTICE\.version/);
 const log=readFileSync(new URL("../src/lib/changelog.ts",import.meta.url),"utf8");assert.ok(log.includes('"version":"V4.5.42"'));assert.ok(!log.includes("V4.5.42 kandidato dalis (TEST dar nevykdytas)"));
});

test("One release source: historical changelogs project newer entries; sidebar, settings, server and build marker share release identity",()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
 for(const [path,cutoff] of [["../src/lib/changelog.ts","V4.5.100"],["../../src/lib/changelog.ts","V4.5.97"]]){
  const log=read(path);
  const projected=releaseChangelogAfter(cutoff);
  assert.equal(projected[0].version,RELEASE_NOTICE.version);
  assert.equal(projected[0].title,RELEASE_NOTICE.title);
  assert.equal(new Set(projected.map(n=>n.version)).size,projected.length);
  assert.match(log,/import \{releaseChangelogAfter\} from "[^"]*release-notice\.mjs"/);
  assert.ok(log.includes('...releaseChangelogAfter("'+cutoff+'"),'));
  const historical=log.split("export const CHANGELOG")[1].split("export const ROADMAP")[0];
  for(const match of historical.matchAll(/["']?version["']?\s*:\s*["'](V\d+\.\d+\.\d+)["']/g)){
   assert.ok(releaseOrdinal(match[1])<=releaseOrdinal(cutoff),"New versions must only be added to release-notice.mjs");
  }
 }
 for(const p of ["../src/components/app/AppShell.tsx","../src/routes/settings-candidate.tsx","../src/routes/changes-candidate.tsx","../src/components/app/PwaUpdate.tsx"])assert.match(read(p),/import \{SA_RELEASE_VERSION\} from "@\/lib\/release-version"/);
 assert.match(read("../../scripts/build-workspace.mjs"),/JSON\.stringify\(\{buildId,version:RELEASE_NOTICE\.version\}\)/);
 assert.match(read("../server/release-notice-handler.mjs"),/import \{RELEASE_NOTICE,RELEASE_ORDINAL,releaseOrdinal,knownReleaseVersion\} from "\.\.\/src\/lib\/release-notice\.mjs"/);
 assert.ok(knownReleaseVersion("V4.5.102"));
 assert.equal(pendingReleaseNotices(releaseOrdinal("V4.5.101"))[0].version,"V4.5.102");
});
