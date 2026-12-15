import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {makeTabelis,monthDays} from "../src/lib/tabelis-report.mjs";
import {validViewStart,viewPeriodKey,readViewPeriod,saveViewPeriod} from "../src/lib/tabelis-view-period.mjs";
const days=monthDays("2026-12"),today="2026-12-11";
test("valid personal cutoff is in selected month and not future",()=>{assert.equal(validViewStart(days,today,today),today);for(const d of [null,"2026-11-30","2026-12-12","2026-12-99"])assert.equal(validViewStart(days,d,today),null)});
test("local view preference isolates accounts and organizations and is reversible",()=>{const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)},a=viewPeriodKey("org","director"),b=viewPeriodKey("org","manager");assert.equal(saveViewPeriod(storage,a,today),true);assert.equal(readViewPeriod(storage,a),today);assert.equal(readViewPeriod(storage,b),null);assert.equal(readViewPeriod(storage,viewPeriodKey("other","director")),null);assert.equal(saveViewPeriod(storage,a,null),true);assert.equal(readViewPeriod(storage,a),null);assert.equal(readViewPeriod(null,a),null)});
test("filter counts actual dates and preserves original month, source and historical receipts",()=>{const p={id:"p",name:"Test",role:"darbuotojas",status:"aktyvus"},a={id:"a",name:"Test",type:"teritorija",status:"aktyvus",assignedPersonIds:["p"]},job=(id,date)=>({id,addressId:"a",type:"teritorija",assignedPersonId:"p",worker:"Test",date,status:"atlikta",completedAt:date+"T10:00:00Z",history:[]}),source={jobs:[job("old","2026-12-10"),job("new",today)],people:[p],addresses:[a],schedules:[]},before=JSON.stringify(source);const full=makeTabelis(source,"2026-12",today,"teritorija"),filtered=makeTabelis(source,"2026-12",today,"teritorija",{fromDay:today});assert.equal(full.stats.done,2);assert.equal(filtered.stats.done,1);assert.equal(filtered.stats.planned,1);assert.equal(filtered.days[0],today);assert.equal(filtered.entries.some(e=>e.id==="old"),false);assert.ok(filtered.warnings.some(w=>w.includes(today)));assert.equal(JSON.stringify(source),before);assert.equal(makeTabelis(source,"2026-12",today,"teritorija").stats.done,2)});
test("confirmed and full month paths stay unfiltered and partial display cannot confirm official month",()=>{const s=readFileSync(new URL("../src/routes/tabelis-candidate.tsx",import.meta.url),"utf8");assert.ok(s.includes("view&&!view.closed&&month===view.today.slice(0,7)?validViewStart"));assert.ok(s.includes("blocked||viewStart||!view?.eligible"));assert.ok(s.includes("session.director===true"));assert.ok(s.includes("confirmed.closed||month!==confirmed.today.slice(0,7)"));assert.ok(s.includes("validViewStart(monthDays(month),periodDate,confirmed.today)"));assert.ok(s.includes("saveSharedPeriod(periodDate)"));assert.ok(s.includes("type=\"date\""));});

test("V4.5.96 addresses open and switch months in full-month mode, explicit partial view remains reversible",()=>{
 const s=readFileSync(new URL("../src/routes/tabelis-candidate.tsx",import.meta.url),"utf8");
 assert.match(s,/\[fullPeriod,setFullPeriod\]=useState\(true\)/);
 assert.match(s,/function changeMonth[\s\S]*?setPeriodDate\(""\);setFullPeriod\(true\)/);
 assert.match(s,/setFullPeriod\(start===null\)/);
 assert.match(s,/Rodyti bendrą laikotarpį/);
 assert.match(s,/Rodyti pilną mėnesį/);
 for(const [month,n] of [["2026-02",28],["2028-02",29],["2026-04",30],["2026-12",31]]){
  const report=makeTabelis({jobs:[],people:[],addresses:[],schedules:[]},month,month+"-15","laiptine");
  assert.equal(report.days.length,n);assert.equal(report.days[0],month+"-01");assert.equal(report.weeks.flat().length,n);
 }
});
