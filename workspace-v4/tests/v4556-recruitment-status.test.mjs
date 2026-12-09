import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {recruitmentCounts,recruitmentMatches} from "../src/lib/recruitment-status.mjs";
import {validateLinkCommand} from "../server/recruitment-contract.mjs";
import {rowOf} from "../server/core-contract.mjs";
import {confirmMutation} from "../src/lib/core-client-contract.mjs";
test("status filters count legacy records as active and never count inactive twice",()=>{
 const links=[{id:"a"},{id:"b",active:true},{id:"c",active:false}];
 assert.deepEqual(recruitmentCounts(links),{all:3,active:2,inactive:1});
 assert.deepEqual(links.filter(l=>recruitmentMatches(l,"inactive")).map(l=>l.id),["c"]);
 assert.deepEqual(links.filter(l=>recruitmentMatches(l,"active")).map(l=>l.id),["a","b"]);
});
test("status command rejects foreign scope and client confirms exact state",()=>{
 for(const action of ["activate","deactivate"]){assert.deepEqual(validateLinkCommand({action,id:"a"}),{action,id:"a"});assert.throws(()=>validateLinkCommand({action,id:"a",organization:"foreign"}));assert.throws(()=>confirmMutation("recruitmentLinks",{action,id:"a"},{ok:true,id:"a",active:action!=="activate"}));assert.equal(confirmMutation("recruitmentLinks",{action,id:"a"},{ok:true,id:"a",active:action==="activate"}).active,action==="activate");}
 const row={id:"a",created_at:"2026-12-09T10:00:00Z",data_json:JSON.stringify({title:"x",url:"https://example.invalid"})};
 assert.equal(rowOf("recruitmentLinks",row).active,true);
 const inactive=rowOf("recruitmentLinks",{...row,data_json:JSON.stringify({title:"x",url:"https://example.invalid",_inactiveAt:"2026-12-09T10:00:00Z",_inactiveEnabledUsers:["private"]})});
 assert.equal(inactive.active,false);assert.equal(Object.hasOwn(inactive,"_inactiveEnabledUsers"),false);
});
test("inactive UI hides due dates and legacy empty trash without removing recovery",()=>{
 const read=p=>readFileSync(new URL("../src/"+p,import.meta.url),"utf8");
 const a=read("components/app/AdReminderCards.tsx"),b=read("routes/people-candidate.tsx"),c=read("components/app/RecordTrash.tsx");
 for(const marker of ['Deaktyvuoti skelbimą','Aktyvuoti skelbimą','fmt(active?state?.nextDue:null)','recruitmentMatches(l,filter)','onShowAll();setExpandedId(target)','active&&enabled'])assert.ok(a.includes(marker),marker);
 assert.ok(b.includes('recruitmentCounts(recruitmentLinks)'));assert.ok(!b.includes('Nuorodos saugomos įmonės D1'));assert.ok(c.includes('if(!loading&&!error&&!rows.length)return null;'));assert.ok(c.includes('Pašalintos skelbimų nuorodos'));
});
