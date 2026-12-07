import test from "node:test";
import assert from "node:assert/strict";
import {normalizeScopes,scopeCommand,scopeReadback} from "../server/dc-control-scope-contract.mjs";
const grantId="00000000-0000-4000-8000-000000000001",revision="00000000-0000-4000-8000-000000000002";
const command={action:"replace",grantId,expectedRevision:null,confirmation:"PATVIRTINTI GPT MODULIU TEISES",scopes:{jobs:"write",objects:"read"}};
test("canonical explicit scope set; empty removes all extensions",()=>{assert.deepEqual(normalizeScopes({objects:"read",jobs:"write"}),{jobs:"write",objects:"read"});assert.deepEqual(normalizeScopes({}),{});assert.deepEqual(scopeCommand(command).scopes,command.scopes);});
test("no wildcards, personnel escalation, or prototype keys",()=>{for(const bad of [{personnel:"critical"},{"*":"critical"},{jobs:"admin"},{other:"read"},JSON.parse('{"__proto__":"read"}'),[]])assert.throws(()=>normalizeScopes(bad));});
test("exact owner command, expected revision and no caller org",()=>{for(const x of [{confirmation:"yes"},{expectedRevision:"stale"},{grantId:"fake"},{organizationId:"foreign"},{action:"grant"}])assert.throws(()=>scopeCommand({...command,...x}));assert.equal(scopeCommand({...command,expectedRevision:revision}).expectedRevision,revision);});
test("scope lookup is bound to the active parent and exact org",()=>{const grant={id:grantId,organizationId:"o",revokedAt:null};const row={grantId,organizationId:"o",revision,scopesJson:'{"jobs":"write"}'};assert.equal(scopeReadback(row,grant,"jobs").level,"write");assert.equal(scopeReadback(row,grant,"objects"),null);assert.equal(scopeReadback(row,{...grant,revokedAt:"now"},"jobs"),null);assert.equal(scopeReadback({...row,organizationId:"other"},grant,"jobs"),null);});
