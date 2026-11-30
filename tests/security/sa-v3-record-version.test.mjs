import test from 'node:test';
import assert from 'node:assert/strict';
import {recordVersion,RECORD_VERSION} from '../../server/security/record-version.ts';
const at='2026-11-30T12:00:00.000Z';
test('same persisted state has deterministic version',async()=>{const v=await recordVersion(at,'{"notes":"ž"}');assert.match(v,RECORD_VERSION);assert.equal(v,await recordVersion(at,'{"notes":"ž"}'))});
test('same timestamp with changed content invalidates stale version',async()=>{assert.notEqual(await recordVersion(at,'{"notes":"a"}'),await recordVersion(at,'{"notes":"b"}'))});
test('timestamp change invalidates version even with identical JSON',async()=>{assert.notEqual(await recordVersion(at,'{}'),await recordVersion('2026-11-30T12:00:00.001Z','{}'))});
