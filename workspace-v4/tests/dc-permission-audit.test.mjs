import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
const source=readFileSync(new URL("../server/dc-control-scopes.ts",import.meta.url),"utf8");
const id=n=>"10000000-0000-4000-8000-"+String(n).padStart(12,"0");
test("scope audit captures previous and proposed maps, retaining the exact revision conflict guard",()=>{
 const match=source.match(/const log=db\.prepare\("([^"]+)"\+guard\+" AND "\+parent\+" AND "\+unchanged\+" AND "\+freshTemporary\)/);
 assert.ok(match,"audit must remain guarded by admin, active parent and CAS");
 assert.ok(source.includes('...auth,c.grantId,org,...revisionArgs,data,c.grantId,org'));
 const fresh=source.match(/const freshTemporary="([^"]+)";/)?.[1];assert.ok(fresh);
 assert.ok(source.includes('db.batch([log,write,read])'));
 const db=new DatabaseSync(":memory:");try{
 db.exec("CREATE TABLE sa_dc_control_scopes(grant_id TEXT PRIMARY KEY,organization_id TEXT,revision TEXT,scopes_json TEXT);CREATE TABLE sa_activity_log(id TEXT PRIMARY KEY,organization_id TEXT,actor_id TEXT,action TEXT,subject_type TEXT,subject_id TEXT,details_json TEXT);");
 const grant=id(5),org=id(4),admin=id(3),rev=id(7);
 const first=db.prepare(match[1]+"NOT EXISTS(SELECT 1 FROM sa_dc_control_scopes WHERE grant_id=?) AND "+fresh);
 assert.equal(first.run(id(8),org,admin,grant,null,'{"jobs":"read"}',grant,org,grant,'{"jobs":"read"}',grant,org).changes,1);
 const details=a=>JSON.parse(db.prepare("SELECT details_json FROM sa_activity_log WHERE id=?").get(a).details_json);
 assert.deepEqual(details(id(8)),{expectedRevision:null,scopes:{jobs:"read"},before:{}});
 db.prepare("INSERT INTO sa_dc_control_scopes VALUES(?,?,?,?)").run(grant,org,rev,'{"jobs":"read"}');
 const replace=db.prepare(match[1]+"EXISTS(SELECT 1 FROM sa_dc_control_scopes WHERE grant_id=? AND organization_id=? AND revision=?) AND "+fresh);
 assert.equal(replace.run(id(9),org,admin,grant,rev,'{"jobs":"critical"}',grant,org,grant,org,rev,'{"jobs":"critical"}',grant,org).changes,1);
 assert.deepEqual(details(id(9)),{expectedRevision:rev,scopes:{jobs:"critical"},before:{jobs:"read"}});
 assert.equal(replace.run(id(10),org,admin,grant,id(11),'{}',grant,org,grant,org,id(11),'{}',grant,org).changes,0);
 const sec=db.prepare("SELECT unixepoch('now') AS n").get().n;
 const expired={level:"read",expiresAt:sec-1};
 const tryMap=(n,map)=>{const j=JSON.stringify(map);return replace.run(id(n),org,admin,grant,rev,j,grant,org,grant,org,rev,j,grant,org).changes;};
 assert.equal(tryMap(12,{jobs:expired}),0);
 assert.equal(tryMap(13,{jobs:{level:"read",expiresAt:sec+86401}}),0);
 assert.equal(tryMap(14,{jobs:{level:"read",expiresAt:sec+3600}}),1);
 db.prepare("UPDATE sa_dc_control_scopes SET scopes_json=? WHERE grant_id=?").run(JSON.stringify({jobs:expired}),grant);
 assert.equal(tryMap(15,{jobs:expired,objects:"read"}),1);
 assert.equal(tryMap(16,{jobs:{...expired,level:"critical"}}),0);
 assert.equal(tryMap(17,{}),1);
 }finally{db.close()}
});
