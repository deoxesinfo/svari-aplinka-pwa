import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import {makeTabelis,cellSummary} from "../src/lib/tabelis-report.mjs";
import {employeeReport} from "../src/lib/employee-tabelis.mjs";
import {inventoryCommand,inventoryIcons} from "../server/inventory-contract.mjs";
import {vehicleDetailsWithMileageDate} from "../server/inventory-vehicle-details.mjs";
import {validateLinkCommand} from "../server/recruitment-contract.mjs";
import {mutationReadScope} from "../src/lib/d1-read-budget.mjs";
import {confirmMutation} from "../src/lib/core-client-contract.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const person={id:"p",name:"Test",role:"darbuotojas",position:"valytojas",status:"aktyvus",startedAt:"2026-12-01"};
const address={id:"a",name:"Test",type:"laiptine",entrances:8,status:"aktyvus"};
const fact={version:1,addressId:"a",addressName:"Test",personId:"p",personName:"Test",stairs:8};
const j={id:"job",type:"laiptine",addressId:"a",assignedPersonId:"p",date:"2026-12-25",completedAt:"2026-12-18T08:00:00Z",status:"atlikta",tabelisPlan:fact,tabelisCompletion:fact,history:[]};
const src=jobs=>({jobs,people:[person],addresses:[address],schedules:[]});
test("employee cell hides check quantity only; attendance and actual-day completion remain",()=>{
 const r=employeeReport([person],[j],[],"2026-12","2026-12-30");
 assert.equal(r.rows[0].cells["2026-12-18"].done,1);
 assert.equal(r.rows[0].cells["2026-12-25"].done,0);
 const ui=read("src/routes/employee-tabelis-candidate.tsx");
 assert.doesNotMatch(ui,/✓\{c\.done\}/);assert.match(ui,/\{c\.code\|\|""\}/);assert.match(ui,/\{r\.done\}/);
});
test("early work scheduled date, not duplicated on actual date or between open months",()=>{
 const r=makeTabelis(src([j]),"2026-12","2026-12-30","laiptine");
 assert.equal(r.stats.done,8);assert.equal(r.dayTotals["2026-12-25"],8);assert.equal(r.dayTotals["2026-12-18"],0);
 const e=r.entries.find(e=>e.status==="done");assert.equal(e.originalDate,j.date);assert.equal(e.actualDate,"2026-12-18");
 assert.deepEqual(cellSummary([e]).parts,[{status:"done",text:"8",note:"Anks."}]);
 const january={...j,date:"2027-01-02"};
 assert.equal(makeTabelis(src([january]),"2026-12","2026-12-30","laiptine").stats.done,0);
 assert.equal(makeTabelis(src([january]),"2027-01","2026-12-30","laiptine").stats.done,8);
 assert.equal(makeTabelis(src([j]),"2026-12","2026-12-30","laiptine",{reportVersion:4}).dayTotals["2026-12-18"],8);
});
test("early partial completion and manual evidence are not counted twice",()=>{
 const partial={...j,tabelisCompletion:{...fact,stairs:3,partialEntrances:true}};
 const s={...src([partial]),manualWork:[{id:"manual",personId:"p",addressId:"a",personName:"Test",addressName:"Test",day:"2026-12-18",service:"laiptine",quantity:3,createdAt:"2026-12-19",reason:"Fixture"}]};
 const r=makeTabelis(s,"2026-12","2026-12-30","laiptine");assert.equal(r.stats.done,3);assert.equal(r.stats.planned,8);assert.equal(r.stats.missed,5);assert.equal(r.dayTotals["2026-12-25"],3);
 assert.equal(r.entries.find(e=>e.status==="done").plannedQuantity,8);
 assert.ok(r.entries.every(e=>!e.manual));
 const ui=read("src/routes/tabelis-candidate.tsx");for(const label of ["Laiptinių valymas","Teritorijos priežiūra","Planuota data:","Faktinė data:","Darbuotojas:","Darbo kortelė","Rankinis suvedimas"])assert.ok(ui.includes(label));
});
test("optional insurer is backward compatible and preserves reminders and vehicle assignments",()=>{
 const details={plate:"TEST",year:2020,fuel:"dyzelinas",transmission:"mechanine",odometer:100,responsible:"",inspection:null,insurance:"2027-01-31",oilDate:null,oilKm:null,notes:""};
 const c={action:"item_save",id:"10000000-0000-4000-8000-000000000001",revision:1,kind:"vehicle",categoryId:null,name:"Test",unit:"vnt.",minimumMilli:null,location:"",status:"active",icon:inventoryIcons[0],visual:"icon",details};
 assert.deepEqual(inventoryCommand(c).details,details);
 assert.equal(inventoryCommand({...c,details:{...details,insuranceProvider:"Test insurer"}}).details.insuranceProvider,"Test insurer");
 assert.throws(()=>inventoryCommand({...c,details:{...details,insuranceProvider:"x".repeat(151)}}));
 const previous={...details,insuranceProvider:"Test insurer",driverAssignments:[{personId:"p"}],odometerUpdatedAt:"2026-12-01T10:00:00Z"};
 assert.deepEqual(vehicleDetailsWithMileageDate(details,previous,"2026-12-30"),previous);
 assert.equal(vehicleDetailsWithMileageDate({...details,insuranceProvider:""},previous,"2026-12-30").insuranceProvider,"");
});
test("ad title update exact expected title, no URL or reminder changes",()=>{
 const c={action:"rename",id:"ad",title:" New title ",expectedTitle:"Old"};
 assert.deepEqual(mutationReadScope("recruitmentLinks","rename"),["recruitmentLinks"]);
 assert.deepEqual(validateLinkCommand(c),{...c,title:"New title"});
 assert.throws(()=>validateLinkCommand({...c,url:"https://example.invalid"}));assert.throws(()=>validateLinkCommand({...c,title:" "}));
 assert.throws(()=>confirmMutation("recruitmentLinks",c,{ok:true,id:"ad",title:"Wrong"}));
 assert.equal(confirmMutation("recruitmentLinks",c,{ok:true,id:"ad",title:"New title"}).title,"New title");
 const server=read("server/write-recruitment.ts");assert.ok(server.includes("json_extract(data_json,'$.title')=?"));assert.ok(server.includes("json_set(data_json,'$.title',?)"));
 const db=new DatabaseSync(":memory:");try{db.exec("CREATE TABLE links(id TEXT, org TEXT, data_json TEXT)");const original={title:"Old",url:"https://example.invalid",notes:"Notes",_inactiveAt:"date",_inactiveEnabledUsers:["a"]};
 db.prepare("INSERT INTO links VALUES(?,?,?)").run("ad","org",JSON.stringify(original));
 const sql="UPDATE links SET data_json=json_set(data_json,'$.title',?) WHERE org=? AND id=? AND json_extract(data_json,'$.title')=?";
 assert.equal(db.prepare(sql).run("New title","org","ad","Old").changes,1);
 assert.deepEqual(JSON.parse(db.prepare("SELECT data_json FROM links").get().data_json),{...original,title:"New title"});
 assert.equal(db.prepare(sql).run("Other","org","ad","Old").changes,0);
 }finally{db.close();}
 const ui=read("src/components/app/WebJobSettings.tsx");assert.match(ui,/CompactSettingsCard title="Svetainės skelbimai".*icon=\{Globe\}/);assert.match(read("src/components/app/AdReminderCards.tsx"),/Redaguoti skelbimo pavadinimą/);
});
