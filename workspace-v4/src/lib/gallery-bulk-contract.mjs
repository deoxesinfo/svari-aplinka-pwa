import {confirmTrash} from "./media-client-contract.mjs";
// Active gallery only. Freeze an explicit ID list before asking for deletion confirmation.
export async function collectActivePhotoIds(read,expected,valid=()=>true){
 if(!Number.isSafeInteger(expected)||expected<1)throw Error("LIST_CHANGED");
 const ids=new Set();
 for(let page=1;page<=Math.ceil(expected/100);page++){
  if(!valid())throw Error("LIST_CHANGED");
  const p=await read(page);
  if(!valid()||p.total!==expected||p.photos.length!==Math.min(100,expected-(page-1)*100))throw Error("LIST_CHANGED");
  for(const x of p.photos){if(x.trashedAt!==null||x.purgePending||ids.has(x.id))throw Error("LIST_CHANGED");ids.add(x.id);}
 }
 if(!valid()||ids.size!==expected)throw Error("LIST_CHANGED");return [...ids];
}
// Deliberately serial, exact-ID, existing soft-trash API; never purge and never retry an uncertain write.
export async function trashSelectedPhotos(ids,send,valid=()=>true,confirmed=()=>{}){
 if(!ids.length||new Set(ids).size!==ids.length)throw Error("SELECTION_INVALID");
 for(const id of ids){if(!valid())throw Error("MEDIA_ABORTED");confirmTrash(await send(id),id,"trash");confirmed(id);}
}
