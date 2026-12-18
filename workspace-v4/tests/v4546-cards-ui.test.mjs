import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../src/"+p,import.meta.url),"utf8");
test("approved palette shared by work and address views without replacing status colors",()=>{
 const ui=read("components/app/ui-bits.tsx");
 for(const color of ["#FEF3C7","#92400E","#D5EAF6","#124A68","#EADDF5","#602B80"])assert.ok(ui.includes(color));
 assert.match(ui,/laiptine:\{backgroundColor:"#FEF3C7",color:"#92400E"\}/);
 for(const p of ["components/app/JobRow.tsx","components/app/Dashboard.tsx","components/app/AssignedSchedules.tsx","components/app/EmployeeAssignments.tsx","components/app/JobDetailDialog.tsx","routes/staff-candidate.tsx","routes/address-detail-candidate.tsx"])assert.match(read(p),/<ServiceTypePill /);
 assert.match(read("components/app/AddressCard.tsx"),/<AddressService type=\{a.type\}/);
 assert.match(read("components/app/SharedRecordPresentation.tsx"),/function AddressService[\s\S]*?<ServiceTypePill type=\{type\} label=\{ADDRESS_TYPE_LABEL/);
});
test("job management uses scroll content instead of sticky footer and retains guarded actions",()=>{
 const s=read("components/app/JobDetailDialog.tsx"),start=s.indexOf('aria-label="Darbo valdymas"'),end=s.indexOf("<JobFormDialog open={editOpen}",start),card=s.slice(start,end);
 assert.ok(start>=0&&end>start);assert.doesNotMatch(s,/<footer/);
 for(const label of ["Išsaugoti","Redaguoti","Pašalinti","Užbaigti darbą","Atšaukti"])assert.ok(card.includes(label));
 assert.match(card,/onClick=\{save\}/);assert.match(card,/changeStatus\("atlikta"\)/);assert.doesNotMatch(card,/setFinishOpen/);assert.match(card,/gpsProtectionEnabled/);assert.match(card,/pending>0/);
 assert.match(s,/expectedUpdatedAt:job.updatedAt/);assert.match(s,/action:"archive"/);
});
test("address detail retains assignments and create through the shared empty-service plus, not a redundant create button",()=>{
 const s=read("routes/address-detail-candidate.tsx");
 assert.doesNotMatch(s,/Darbų istorija|Vienas darbas \(sena forma\)|<JobRow|<JobFormDialog/);
 for(const x of ["<AssignedSchedules","<AddressFormDialog","<ObjectPlanGallery","<PagedPhotoGallery"])assert.ok(s.includes(x));
 const assigned=read("components/app/AssignedSchedules.tsx"),panel=read("components/app/ServiceAssignmentPanel.tsx");
 assert.ok(!s.includes("Sukurti darbą"));assert.match(assigned,/<WorkAssignmentDialog/);assert.match(assigned,/<ServiceAssignmentPanel/);assert.match(assigned,/onServiceAssign=/);
 assert.match(panel,/!grouped.size&&/);assert.match(panel,/onClick=\{\(\)=>onServiceAssign\(service\)\}/);
 assert.doesNotMatch(panel.slice(panel.indexOf('data-testid="service-assignment-actions"'),panel.indexOf('{!grouped.size')),/<Plus/);
});
