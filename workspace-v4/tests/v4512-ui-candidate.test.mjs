import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
test("V4.5.12 reminder uses one bounded native local datetime and the original Vilnius schedule contract",()=>{
 const s=read("../src/components/app/AdReminderCards.tsx");
 assert.equal((s.match(/type="datetime-local"/g)||[]).length,1);
 assert.doesNotMatch(s,/type="(?:date|time)"/);
 assert.ok(s.includes("vilniusInstant(dateTime)"));
 assert.ok(s.includes("10080*60000"));
 assert.ok(s.includes('action:"schedule",id:link.id,at'));
 assert.ok(s.includes("row.nextDue!==c.at"));
 assert.ok(s.includes("row.revision!==saved.revision"));
 assert.ok(s.includes('dateTime.replace("T"," ")'));
});
test("V4.5.12 photo toolbar keeps gesture handlers, zoom boundaries and accessible controls",()=>{
 const s=read("../src/components/app/PhotoViewer.tsx"),css=read("../src/styles.css");
 for(const label of ["Ankstesnė nuotrauka","Kita nuotrauka","Sumažinti","Padidinti"])assert.ok(s.includes('aria-label="'+label+'"'));
 for(const item of ["zoomTo(view.zoom-.25)","zoomTo(view.zoom+.25)","onClick={()=>apply(1,0,0)}","view.zoom<=1","view.zoom>=5","disabled={index<=0}","disabled={index>=total-1}","onPointerDown={start}","onPointerMove={move}","onPointerCancel=","swipeDirection","touchAction","Atkurti (100 %)","Įprasta peržiūra"])assert.ok(s.includes(item),item);
 assert.doesNotMatch(s,/type="range"|RotateCcw|toggleCompact/);
 assert.match(s,/desktop&&<button/);
 assert.ok(css.includes(".sa-photo-controls button:focus-visible"));
 assert.ok(css.includes(".sa-photo-controls button:disabled"));
 assert.ok(css.includes("min-height:44px"));
});
