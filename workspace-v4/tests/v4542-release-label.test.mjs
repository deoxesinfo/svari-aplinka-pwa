import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {RELEASE_NOTICE,RELEASE_HISTORY,RELEASE_ORDINAL,releaseOrdinal,knownReleaseVersion,pendingReleaseNotices} from "../src/lib/release-notice.mjs";
test("V4.5.42 public release exists, ordered, acknowledged separately and synchronized with changelog",()=>{
 const v="V4.5.42";assert.equal(knownReleaseVersion(v),true);assert.equal(RELEASE_HISTORY.filter(x=>x.version===v).length,1);assert.ok(RELEASE_ORDINAL>=releaseOrdinal(v));assert.ok(RELEASE_HISTORY.every((n,i)=>i===0||releaseOrdinal(n.version)>releaseOrdinal(RELEASE_HISTORY[i-1].version)));assert.equal(pendingReleaseNotices(releaseOrdinal("V4.5.41"))[0].version,v);assert.equal(RELEASE_NOTICE.version,RELEASE_HISTORY.at(-1).version);
 const source=readFileSync(new URL("../src/lib/release-version.ts",import.meta.url),"utf8");assert.match(source,/SA_RELEASE_VERSION=RELEASE_NOTICE\.version/);
 const log=readFileSync(new URL("../src/lib/changelog.ts",import.meta.url),"utf8");assert.ok(log.includes('"version":"V4.5.42"'));assert.ok(!log.includes("V4.5.42 kandidato dalis (TEST dar nevykdytas)"));
});
