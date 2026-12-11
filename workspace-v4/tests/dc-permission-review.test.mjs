import test from "node:test";
import assert from "node:assert/strict";
import {readPermissionDraftHash,validatePermissionDraft,permissionLoginDestination} from "../src/lib/dc-permission-review.mjs";
const id=n=>"10000000-0000-4000-8000-"+String(n).padStart(12,"0"),now=1796976000000;
const draft={version:"sa-owner-draft-v1",id:id(1),client:"svari-aplinka",environment:"preview",origin:"https://sa.example",grantId:id(2),expectedRevision:id(3),org:id(4),adminId:id(5),issuedAt:new Date(now).toISOString(),expiresAt:new Date(now+600000).toISOString(),before:{jobs:"read"},after:{jobs:"write",objects:"read"},reviewHash:"a".repeat(64)};
const ctx={environment:"preview",origin:draft.origin,role:"admin",org:draft.org,adminId:draft.adminId,now,grants:[{grantId:draft.grantId,revision:draft.expectedRevision,scopes:{jobs:"read"},actorEmail:"synthetic@example.test"}]};
const check=(d=draft,c=ctx)=>validatePermissionDraft(JSON.stringify(d),c);
test("exact draft returns only changes and binds current grant, admin and org",()=>{const p=check();assert.deepEqual(p.diff,[{module:"jobs",before:"read",after:"write"},{module:"objects",before:null,after:"read"}]);assert.equal(p.actorEmail,"synthetic@example.test");assert.deepEqual(p.after,draft.after)});
test("hash is a non-authoritative draft, no ordinary navigation effect",()=>{assert.equal(readPermissionDraftHash("#/nustatymai/gpt"),null);assert.equal(readPermissionDraftHash("#/nustatymai/gpt?permissionDraft="+encodeURIComponent(JSON.stringify(draft))),JSON.stringify(draft));for(const bad of ["","%ZZ","a&b"])assert.equal(readPermissionDraftHash("#/nustatymai/gpt?permissionDraft="+bad),"")});
test("wrong environment, origin, role, org, admin, duplicate or stale grant denied",()=>{for(const c of [{...ctx,environment:"production"},{...ctx,origin:"https://other.example"},{...ctx,role:"worker"},{...ctx,org:id(6)},{...ctx,adminId:id(6)},{...ctx,grants:[]},{...ctx,grants:[...ctx.grants,...ctx.grants]},{...ctx,grants:[{...ctx.grants[0],revision:id(6)}]},{...ctx,grants:[{...ctx.grants[0],scopes:{jobs:"critical"}}]}])assert.throws(()=>check(draft,c))});
test("expiry, no-op, invalid scope, parent escalation and malformed fields denied",()=>{assert.throws(()=>check(draft,{...ctx,now:now+600000}));for(const d of [{...draft,after:draft.before},{...draft,after:{personnel:"critical"}},{...draft,after:{jobs:"admin"}},{...draft,ownerVerified:true},{...draft,reviewHash:"fake"},{...draft,expiresAt:new Date(now+600001).toISOString()}])assert.throws(()=>check(d))});
test("new scope row and revoke draft use exact empty/null revision semantics",()=>{const d={...draft,expectedRevision:null,before:{},after:{diagnostics:"read"}},c={...ctx,grants:[{...ctx.grants[0],revision:null,scopes:{}}]};assert.deepEqual(check(d,c).diff,[{module:"diagnostics",before:null,after:"read"}]);assert.deepEqual(check({...draft,after:{}}).diff,[{module:"jobs",before:"read",after:null}])});

test("owner draft login redirect preserves bounded fragment only",()=>{
 const h="#/nustatymai/gpt?permissionDraft="+encodeURIComponent(JSON.stringify(draft));
 assert.equal(permissionLoginDestination(h),"/"+h);
 for(const hash of ["","#//evil.example","#/nustatymai/gpt?permissionDraft=","#/nustatymai/gpt?permissionDraft=%ZZ",h+"&next=x","#/nustatymai/gpt?permissionDraft="+"a".repeat(12001)])assert.equal(permissionLoginDestination(hash),"/");
});

test("temporary scope review preserves expiry and rejects changed expired/overlong grants",()=>{
 const second=Math.floor(ctx.now/1000),temp={level:"write",expiresAt:second+3600};
 assert.deepEqual(check({...draft,after:{jobs:temp}}).diff,[{module:"jobs",before:"read",after:temp}]);
 for(const expiresAt of [second-1,second,second+86401])assert.throws(()=>check({...draft,after:{jobs:{level:"read",expiresAt}}}));
 const d={...draft,before:{jobs:temp,objects:"read"},after:{jobs:{expiresAt:temp.expiresAt,level:temp.level},objects:"write"}};
 const c={...ctx,grants:[{...ctx.grants[0],scopes:d.before}]};
 assert.deepEqual(check(d,c).diff,[{module:"objects",before:"read",after:"write"}]);
});
