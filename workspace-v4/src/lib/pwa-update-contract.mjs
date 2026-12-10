// In-memory only. A pending photo blocks automatic reload until verified or disposed.
const holds=new Set();
export function holdUpdate(){const id=Symbol();holds.add(id);return ()=>holds.delete(id);}
export function updateHeld(){return holds.size>0;}
export function validBuildId(v){return typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);}
export function mayAutoReload({current,remote,visible,held,dirty,dialog,busy}){return validBuildId(current)&&validBuildId(remote)&&current!==remote&&visible===true&&!held&&!dirty&&!dialog&&!busy;}

const photos=new Set(),listeners=new Set();
export function holdPhoto(){const token=Symbol(),release=holdUpdate();photos.add(token);for(const cb of listeners)cb();return ()=>{if(photos.delete(token)){release();for(const cb of listeners)cb();}};}
export function pendingPhotos(){return photos.size;}
export function subscribePhotos(cb){listeners.add(cb);return ()=>listeners.delete(cb);}

export function parseVersionMarker(value){
 if(!validBuildId(value?.buildId))return null;
 const version=typeof value.version==="string"&&/^V\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(value.version)?value.version:null;
 return {buildId:value.buildId,version};
}
export function reloadDecision({current,remote,visible,held,dirty,dialog,busy,confirmed=false}){
 if(!validBuildId(current)||!validBuildId(remote)||current===remote)return "none";
 if(held||dialog||busy||visible!==true)return "wait";
 return dirty&&!confirmed?"confirm":"reload";
}

// Only actual changed controls are tracked; a navigation click is not an edit.
// A closed dialog is covered by its lifetime, not a permanent dirty latch.
export function createUpdateDraftTracker(){
 const entries=new Map();
 const value=el=>el.type==="checkbox"||el.type==="radio"?String(el.checked):String(el.value??el.textContent??"");
 return {
  begin(el){if(!entries.has(el))entries.set(el,{before:value(el),changed:false});},
  change(el){const old=entries.get(el);entries.set(el,{before:old?.before??null,changed:true});},
  clear(root){for(const el of entries.keys())if(root===el||root?.contains?.(el))entries.delete(el);},
  dirty(){let dirty=false;for(const [el,item] of entries){if(!el.isConnected||item.changed&&item.before!==null&&value(el)===item.before){entries.delete(el);continue;}if(item.changed)dirty=true;}return dirty;}
 };
}
