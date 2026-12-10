import test from "node:test";
import assert from "node:assert/strict";
import {namedTemplateCommand,readNamedTemplate,writeNamedTemplate,NAMED_TEMPLATE_LIMIT} from "../server/named-access-templates.mjs";
import {prepareAccount} from "../server/account-contract.mjs";
import {buildAccountBatch} from "../server/account-write-sql.mjs";
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0"),now="2026-12-10T00:00:00Z";
const command={action:"save_named_template",id:null,revision:null,name:" Vadybininkas A ",role:"manager",permissions:{jobs:"view",people:"edit"},routePermissions:{tabelis:"edit"}};
test("named templates normalize name and fail closed for unknown rights, admin and injected org",()=>{
 const v=namedTemplateCommand(command);assert.equal(v.name,"Vadybininkas A");assert.equal(v.nameKey,"vadybininkas a");assert.equal(v.permissions.jobs,"view");assert.equal(v.permissions.settings,"none");assert.equal(v.routePermissions.tabelis,"edit");assert.equal(NAMED_TEMPLATE_LIMIT,200);
 for(const cmd of [{...command,name:" "},{...command,name:"x".repeat(81)},{...command,role:"admin"},{...command,permissions:{unknown:"edit"}},{...command,permissions:{account:"edit"}},{...command,organization_id:"foreign"},{...command,routePermissions:{unknown:"edit"}},{...command,id:id(1)},{...command,revision:id(2)}])assert.throws(()=>namedTemplateCommand(cmd));
 assert.equal(readNamedTemplate({id:id(1),revision:id(2),name:"Test",role:"worker",permissions_json:'{"jobs":"view"}',updated_at:now}).permissions.jobs,"view");
});
test("named template mutations use organization and actor scope, revision and bounded insert",async()=>{
 const auth="EXISTS(SELECT 1 WHERE ?='hash' AND ?='org' AND ?='actor')",args=["hash","org","actor"],ids={id:id(1),revision:id(2)},calls=[];
 const fake={prepare(sql){return {bind(...values){calls.push({sql,values});assert.equal((sql.match(/\?/g)||[]).length,values.length);return {run:async()=>({success:true,meta:{changes:1}}),first:async()=>sql.startsWith("SELECT id FROM")?null:{id:id(1),revision:id(2),name:"Vadybininkas A",role:"manager",permissions_json:JSON.stringify(namedTemplateCommand(command).permissions),route_permissions_json:JSON.stringify(namedTemplateCommand(command).routePermissions),updated_at:now}}}}}};
 const saved=await writeNamedTemplate(fake,command,"org","actor",auth,args,ids,now);assert.equal(saved.namedTemplate.id,id(1));assert.ok(calls[0].sql.includes("ON CONFLICT DO NOTHING"));assert.ok(calls[0].sql.includes("count(*)"));assert.ok(calls[0].sql.includes(auth));assert.ok(calls[0].values.includes(NAMED_TEMPLATE_LIMIT));
 calls.length=0;await writeNamedTemplate(fake,{...command,id:id(1),revision:id(3)},"org","actor",auth,args,ids,now);assert.match(calls[0].sql,/organization_id=\? AND id=\? AND revision=\?/);assert.ok(calls[0].values.includes(id(3)));
 calls.length=0;await writeNamedTemplate(fake,{action:"delete_named_template",id:id(1),revision:id(3)},"org","actor",auth,args,ids,now);assert.match(calls[0].sql,/organization_id=\? AND id=\? AND revision=\?/);
});
test("permission history captures previous and new rights in the guarded atomic lifecycle event",()=>{
 const target={userId:id(3),role:"manager",state:"active",email:"test@example.com",revision:id(4),permissions:{jobs:"view",account:"edit"}};
 const p=prepareAccount({action:"permissions",userId:target.userId,revision:target.revision,permissions:{jobs:"edit"}},{id:id(1),org:id(2)},target,null,{user:id(5),event:id(6)},now);
 assert.equal(p.previousPermissions.jobs,"view");assert.equal(p.permissions.jobs,"edit");assert.equal(p.previousPermissions.account,undefined);
 const b=buildAccountBatch(p,"hash","SELECT ? AS token,'a' AS userId,'o' AS organizationId,'admin' AS role"),l=b.find(s=>s.kind==="lifecycle");assert.match(l.sql,/previousPermissions/);assert.ok(l.args.some(a=>typeof a==="string"&&a.includes('"jobs":"view"')));assert.ok(l.args.some(a=>typeof a==="string"&&a.includes('"jobs":"edit"')));assert.equal((l.sql.match(/\?/g)||[]).length,l.args.length);
});

test("newly supported module grants survive named templates without default expansion",()=>{const p=namedTemplateCommand({...command,permissions:{settings:"view",analytics:"view",storage:"view",history:"edit",changes:"view"}}).permissions;assert.equal(p.settings,"view");assert.equal(p.analytics,"view");assert.equal(p.history,"edit");assert.equal(p.jobs,"none");});
