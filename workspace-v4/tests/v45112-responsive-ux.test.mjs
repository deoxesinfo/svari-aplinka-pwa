import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {dropdownPosition} from "../src/components/ui/smart-select-position.mjs";
const read=p=>readFileSync(new URL("../src/"+p,import.meta.url),"utf8");
test("phone and desktop popovers align below, flip upward near bottom, clamp to visible viewport",()=>{
 for(const viewport of [{left:0,top:0,width:390,height:844},{left:0,top:0,width:1440,height:900},{left:20,top:100,width:320,height:400}]){
  const r={left:viewport.left+16,top:viewport.top+50,bottom:viewport.top+90,width:viewport.width-32};
  const p=dropdownPosition(r,viewport);
  assert.equal(p.left,r.left);assert.equal(p.top,r.bottom+4);assert.equal(p.above,false);
  assert.ok(p.maxHeight<=260&&p.top+p.maxHeight<=viewport.top+viewport.height-8);
  const low={...r,top:viewport.top+viewport.height-60,bottom:viewport.top+viewport.height-20};
  const up=dropdownPosition(low,viewport);assert.equal(up.above,true);assert.equal(up.top,low.top-4);assert.ok(up.top-up.maxHeight>=viewport.top+8);
  const wide=dropdownPosition({...r,left:-100,width:2000},viewport);
  assert.equal(wide.left,viewport.left+8);assert.ok(wide.left+wide.width<=viewport.left+viewport.width-8);
 }
});
test("shared select stays in dialog DOM with top-layer scrolling, native fallback and no in-flow expansion",()=>{
 const s=read("components/ui/smart-select.tsx"),css=read("styles.css");
 assert.match(s,/popover="manual"/);assert.match(s,/panel\.showPopover\(\)/);assert.match(s,/panel\.hidePopover\(\)/);
 assert.match(s,/!supportsPopover\|\|props\.multiple/);assert.match(s,/dispatchEvent\(new Event\("change"/);
 assert.doesNotMatch(css,/sa-smart-select\[data-open=true\]\{height:auto/);assert.match(css,/\.sa-smart-select-list\{position:fixed/);assert.match(css,/\.sa-smart-select-trigger\{display:flex;align-items:center/);
});
test("same warning source on planning and bell, existing admin conflict and recovery guards, camera only quick button",()=>{
 const core=read("lib/core-data.tsx"),bell=read("components/app/ReleaseBell.tsx"),calendar=read("routes/calendar-candidate.tsx"),quick=read("components/app/JobQuickActions.tsx"),css=read("styles.css");
 assert.match(core,/serviceConflicts=session.role==="admin"&&data\?/);assert.match(core,/scheduleWarnings:ScheduleWarning\[\]=serviceConflicts.map/);
 assert.match(calendar,/warnings=\{core.scheduleWarnings\}/);assert.match(bell,/useOptionalCoreData\(\)\?\.scheduleWarnings/);
 assert.match(calendar,/setAddressFilter\(w\.addressId\?\?""\)/);assert.match(bell,/<ScheduleWarnings warnings=\{warnings\}/);assert.doesNotMatch(bell,/const total=.*warnings/);
 assert.match(quick,/sa-job-quick-camera/);assert.match(css,/\(hover:hover\) and \(pointer:fine\)\{\.sa-job-quick-camera\{display:none!important/);
 assert.match(quick,/<JobPhotoGallery/);assert.match(quick,/applicationEdit\(session,"photos"\)/);
});

test("V4.5.115 camera and assignment dialogs keep vertical scroll and bounded native dates",()=>{
 const quick=read("components/app/JobQuickActions.tsx"),assign=read("components/app/WorkAssignmentDialog.tsx"),css=read("styles.css");
 const photo=quick.slice(quick.indexOf("function QuickPhotoDialog"),quick.indexOf("function QuickNotesDialog"));
 assert.match(photo,/sa-quick-photo-dialog/);assert.doesNotMatch(photo,/onTouchStart=|onTouchEnd=/);assert.match(photo,/pendingPhotos\(\)/);assert.match(photo,/<JobPhotoGallery/);
 assert.match(assign,/sa-assignment-dialog/);assert.match(assign,/sa-assignment-form/);assert.match(css,/\.sa-quick-photo-dialog,\.sa-assignment-dialog\{[^}]*overflow-x:hidden;overflow-y:auto/);assert.match(css,/\.sa-assignment-form input\[type=date\][^\{]*\{[^}]*max-width:100%/);
});
