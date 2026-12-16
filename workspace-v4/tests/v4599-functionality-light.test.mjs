import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
test("shared stairwell pill preserves other service colors",()=>{
 const s=read("../src/components/app/ui-bits.tsx");
 assert.match(s,/laiptine:\{backgroundColor:"#FEF3C7",color:"#92400E"\}/);
 assert.match(s,/teritorija:\{backgroundColor:"#D5EAF6",color:"#124A68"\}/);
 assert.match(s,/abu:\{backgroundColor:"#EADDF5",color:"#602B80"\}/);
});
test("assignment row reserves a flexible address column and wraps controls",()=>{
 const s=read("../src/components/app/EmployeeAssignments.tsx");
 assert.ok(s.includes("grid-cols-[auto_minmax(0,1fr)]"));
 assert.ok(s.includes("lg:grid-cols-[auto_minmax(0,1fr)_auto]"));
 assert.ok(s.includes("col-span-2 flex flex-wrap"));
 assert.ok(s.includes("col-span-full min-w-0"));
});
