import test from "node:test";
import assert from "node:assert/strict";
import {normalizeScopes,scopeCommand,scopeReadback,scopeReviewCommand} from "../server/dc-control-scope-contract.mjs";
const grantId="00000000-0000-4000-8000-000000000001",revision="00000000-0000-4000-8000-000000000002";
const command={action:"replace",grantId,expectedRevision:null,confirmation:"PATVIRTINTI GPT MODULIU TEISES",scopes:{jobs:"write",objects:"read"}};
test("canonical explicit scope set; empty removes all extensions",()=>{assert.deepEqual(normalizeScopes({objects:"read",jobs:"write"}),{jobs:"write",objects:"read"});assert.deepEqual(normalizeScopes({}),{});assert.deepEqual(scopeCommand(command).scopes,command.scopes);});
test("no wildcards, personnel escalation, or prototype keys",()=>{for(const bad of [{personnel:"critical"},{"*":"critical"},{jobs:"admin"},{other:"read"},JSON.parse('{"__proto__":"read"}'),[]])assert.throws(()=>normalizeScopes(bad));});
test("exact owner command, expected revision and no caller org",()=>{for(const x of [{confirmation:"yes"},{expectedRevision:"stale"},{grantId:"fake"},{organizationId:"foreign"},{action:"grant"}])assert.throws(()=>scopeCommand({...command,...x}));assert.equal(scopeCommand({...command,expectedRevision:revision}).expectedRevision,revision);});
test("scope lookup is bound to the active parent and exact org",()=>{const grant={id:grantId,organizationId:"o",revokedAt:null};const row={grantId,organizationId:"o",revision,scopesJson:'{"jobs":"write"}'};assert.equal(scopeReadback(row,grant,"jobs").level,"write");assert.equal(scopeReadback(row,grant,"objects"),null);assert.equal(scopeReadback(row,{...grant,revokedAt:"now"},"jobs"),null);assert.equal(scopeReadback({...row,organizationId:"other"},grant,"jobs"),null);});

test("phone review is scoped to authenticated admin, organization, environment and server clock; manual form unchanged",()=>{
 const org="10000000-0000-4000-8000-000000000010",adminId="10000000-0000-4000-8000-000000000011",now=1796976000000;
 const ctx={environment:"preview",org,adminId,now};
 const review={id:"10000000-0000-4000-8000-000000000012",org,adminId,environment:"preview",issuedAt:new Date(now).toISOString(),expiresAt:new Date(now+600000).toISOString()};
 assert.deepEqual(scopeReviewCommand(command,ctx),scopeCommand(command));
 assert.deepEqual(scopeReviewCommand({...command,review},ctx),scopeCommand(command));
 for(const c of [{...ctx,environment:"production"},{...ctx,environment:null},{...ctx,org:revision},{...ctx,adminId:revision},{...ctx,now:now+600000},{...ctx,now:now-60001}])assert.throws(()=>scopeReviewCommand({...command,review},c),/CONTROL_SCOPE_INVALID/);
 for(const r of [{...review,ownerVerified:true},{...review,id:"bad"},{...review,expiresAt:new Date(now+600001).toISOString()}])assert.throws(()=>scopeReviewCommand({...command,review:r},ctx),/CONTROL_SCOPE_INVALID/);
});

test("temporary scopes retain expiry; invalid and >24h grants are rejected; expired readback is denied",()=>{
 const now=Date.now(),second=Math.floor(now/1000),temp={level:"write",expiresAt:second+3600};
 const c={...command,scopes:{jobs:temp,objects:"read"}};
 assert.deepEqual(scopeReviewCommand(c,{now}).scopes,c.scopes);
 assert.throws(()=>scopeReviewCommand({...c,scopes:{jobs:{level:"read",expiresAt:second+86401}}},{now}),/CONTROL_SCOPE_INVALID/);
 assert.throws(()=>normalizeScopes({jobs:{level:"write",expiresAt:String(second)}}),/CONTROL_SCOPE_INVALID/);
 const grant={id:grantId,organizationId:"o",revokedAt:null};
 const row={grantId,organizationId:"o",revision,scopesJson:JSON.stringify(c.scopes)};
 assert.equal(scopeReadback(row,grant,"jobs").level,"write");
 assert.equal(scopeReadback({...row,scopesJson:JSON.stringify({jobs:{level:"critical",expiresAt:second}})},grant,"jobs"),null);
});
