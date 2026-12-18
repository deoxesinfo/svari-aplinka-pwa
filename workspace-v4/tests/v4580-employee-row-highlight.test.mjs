import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../src/routes/"+p,import.meta.url),"utf8");
const ui=read("employee-tabelis-candidate.tsx"),css=read("employee-tabelis-highlight.css");
test("hover and selected employee highlight cover every body cell including sticky name and final totals",()=>{
 assert.ok(ui.includes('className="employee-attendance-row universal-tabelis-row" data-highlighted={highlightedPerson===r.person.id}'));
 assert.ok(ui.includes('className="employee-attendance-table universal-tabelis w-max min-w-full border-collapse text-xs"'));
 assert.ok(ui.includes('scope="row" className="sticky left-0 z-[1] border bg-card'));
 assert.match(css,/\.universal-tabelis-row\[data-highlighted="true"\] > :is\(th, td\)/);
 assert.match(css,/\(hover: hover\) and \(pointer: fine\)/);
 assert.ok(read("tabelis-candidate.tsx").includes("universal-tabelis-row"));
 assert.match(css,/\.universal-tabelis-day:hover \{ outline: 1px solid #36805a/);
 assert.match(css,/\.universal-tabelis-row:hover > :is\(th, td\)/);
 assert.match(css,/\.universal-tabelis-row:hover > th/);
});
test("translucent background does not replace date and status colors, intercept clicks or change layout",()=>{
 assert.match(css,/background-image: linear-gradient\(rgba\(22, 101, 52, \.12\)/);
 assert.doesNotMatch(css,/background-color\s*:|position\s*:|pointer-events\s*:|width\s*:|height\s*:|padding\s*:|font-weight\s*:/);
 assert.ok(ui.includes('backgroundColor:d===today?"#dbeafe":dayIsOff(d)?"#faeeee":undefined'));
 assert.ok(ui.includes('backgroundColor:ATTENDANCE_COLORS[k]'));
 assert.ok(ui.includes('backgroundColor:c.code?ATTENDANCE_COLORS[c.code]:undefined'));
 assert.ok(ui.includes('onClick={()=>{if(!suppressClick.current)setSelected({person:r.person,day:d,cell:c})}}'));
 assert.ok(ui.includes('{fmt(r.workedDays)}'));
 assert.ok(ui.includes('{r.incoming}/{r.outgoing}'));
 assert.ok(ui.includes('{r.done}'));
});
test("tap or keyboard toggles one employee locally, filter changes clear selection without reads",()=>{
 assert.match(ui,/\[highlightedPerson,setHighlightedPerson\]=useState<string\|null>\(null\)/);
 assert.ok(ui.includes('aria-pressed={highlightedPerson===r.person.id}'));
 assert.ok(ui.includes('onClick={()=>setHighlightedPerson(id=>id===r.person.id?null:r.person.id)}'));
 assert.ok(ui.includes('useEffect(()=>{setHighlightedPerson(null)},[month,person,position,archive])'));
 assert.ok(ui.includes('},[month,refresh,revisions,memory])'));
});
