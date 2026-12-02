// In-memory only. A pending photo blocks automatic reload until verified or disposed.
const holds=new Set();
export function holdUpdate(){const id=Symbol();holds.add(id);return ()=>holds.delete(id);}
export function updateHeld(){return holds.size>0;}
export function validBuildId(v){return typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);}
export function mayAutoReload({current,remote,visible,held,dirty,dialog,busy}){return validBuildId(current)&&validBuildId(remote)&&current!==remote&&visible===true&&!held&&!dirty&&!dialog&&!busy;}
