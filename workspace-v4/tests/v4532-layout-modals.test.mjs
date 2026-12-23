import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {inventoryIconCatalog,inventoryIconIds,filterInventoryIcons} from "../src/lib/inventory-icon-catalog.mjs";
import {installModalScrollLock} from "../src/lib/modal-scroll-lock.mjs";
const read=p=>readFileSync(new URL("../src/"+p,import.meta.url),"utf8");
test("V4.5.32 inventory grid contains wide table and keeps mobile shell width",()=>{
 const route=read("routes/inventory-candidate.tsx"),shell=read("components/app/AppShell.tsx");
 assert.ok(route.includes("grid-cols-[minmax(0,1fr)]"));assert.ok(route.includes("min-w-0 w-full max-w-full overflow-x-auto overscroll-x-contain"));
 assert.ok(shell.includes("sticky top-0 z-30 flex w-full min-w-0"));assert.ok(shell.includes("relative mx-auto w-full min-w-0"));
});
test("130 distinct icons with fixed height across groups and search",()=>{
 assert.equal(inventoryIconIds.length,130);assert.equal(new Set(inventoryIconIds).size,130);
 for(const [g,n] of [["valymas",35],["irankiai",35],["iranga",30],["kitos",30]])assert.equal(filterInventoryIcons(g,"").length,n);
 assert.ok(inventoryIconCatalog.some(x=>x.id==="saw"));assert.ok(read("components/app/InventoryIconArt.tsx").includes('case "rake":shape='));
 const picker=read("components/app/InventoryIconPicker.tsx");assert.ok(picker.includes("h-[min(88dvh,760px)]"));assert.ok(picker.includes("min-h-0 flex-1 overflow-y-auto"));assert.ok(picker.includes("w-full shrink-0"));
});
test("shared confirmation keeps destructive safeguards and replaces native confirms",()=>{
 const a=read("components/ui/alert-dialog.tsx"),u=read("components/app/ui-bits.tsx");
 assert.ok(a.includes("rounded-[24px]"));assert.ok(a.includes("sa-confirm-panel"));assert.ok(u.includes("variant:confirmVariant"));assert.ok(u.includes("e.preventDefault();void onConfirm()"));
 for(const p of ["routes/inventory-candidate.tsx","components/app/InventoryGallery.tsx","components/app/AccountManagementCandidate.tsx","components/app/JobPhotoGallery.tsx"]){const s=read(p);assert.ok(s.includes("await ask("));assert.ok(!s.includes("window.confirm("));}
 const completion=read("components/app/WorkerCompletion.tsx");assert.doesNotMatch(completion,/await ask\(|window\.confirm\(/);assert.match(completion,/pendingPhotos\(\)/);assert.match(completion,/JOB_OWN_PHOTO_REQUIRED/);assert.match(completion,/GPS_POSITION_INVALID/);
 const route=read("routes/inventory-candidate.tsx"),trash=read("components/app/RecordTrash.tsx");const purge=route.match(/async function permanentDelete[^\n]+/)[0];assert.ok(purge.includes('await ask({'));assert.ok(purge.includes('confirmVariant:"destructive"'));assert.ok(purge.includes('action:"item_delete",id:i.id,revision:i.revision,confirmed:true'));assert.ok(!purge.includes('action:"item_trash"'));assert.ok(trash.includes("return <AvatarTrash"));
});
test("modal scroll lock holds through nested dialogs and restores last original position",()=>{
 const classes=new Set(),props=new Map(),events=new Map(),listeners=new Map();let changed;let list=[];let restored=[];let frame;
 class El{constructor(z=0){this.z=z;this.children=[];this.isConnected=true;this.parentElement=null;this.inert=false;}getAttribute(){return null;}hasAttribute(){return false;}getClientRects(){return [1];}querySelector(){return null;}contains(el){return el===this;}matches(){return false;}}
 const root=new El();root.clientWidth=380;root.classList={add:x=>classes.add(x),remove:x=>classes.delete(x)};root.style={setProperty:(k,v)=>props.set(k,v),removeProperty:k=>props.delete(k)};
 const body=new El(),doc={documentElement:root,body,querySelectorAll:()=>list,addEventListener:(k,v)=>events.set(k,v),removeEventListener:k=>events.delete(k)};
 const win={Node:El,Element:El,scrollX:0,scrollY:345,innerWidth:390,getComputedStyle:e=>({visibility:"visible",zIndex:String(e.z),touchAction:"auto",overflowY:"visible",overflowX:"visible"}),MutationObserver:class{constructor(f){changed=f;}observe(){}disconnect(){}},addEventListener:(k,v)=>listeners.set(k,v),removeEventListener:k=>listeners.delete(k),requestAnimationFrame:f=>{frame=f;return 1},cancelAnimationFrame:()=>{frame=null},scrollTo:(x,y)=>restored.push([x,y])};
 const stop=installModalScrollLock(doc,win);assert.ok(!classes.has("sa-modal-locked"));
 const first=new El(50),second=new El(101);list=[first];changed();assert.equal(props.get("--sa-scroll-top"),"-345px");
 let prevented=false;events.get("touchmove")({target:new El(),cancelable:true,preventDefault:()=>{prevented=true},touches:[{clientX:0,clientY:0}]});assert.equal(prevented,true);
 win.scrollY=0;list=[first,second];changed();assert.equal(props.get("--sa-scroll-top"),"-345px");
 list=[first];changed();assert.ok(classes.has("sa-modal-locked"));assert.equal(restored.length,0);
 list=[];changed();assert.ok(!classes.has("sa-modal-locked"));assert.deepEqual(restored[0],[0,345]);frame?.();assert.deepEqual(restored.at(-1),[0,345]);stop();
});
