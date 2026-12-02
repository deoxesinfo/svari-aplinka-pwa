import {useEffect,useRef,useState} from "react";
import {photoReadPath} from "./media-client-contract.mjs";
import {fullPhotoCacheKey,galleryPrefetchWindow} from "./gallery-prefetch.mjs";
import type {ViewerPhoto} from "@/components/app/PhotoViewer";
export function useGalleryFullPhotos(photos:ViewerPhoto[],selected:ViewerPhoto|null,visibleIds:string[]=[]){
 const wanted=galleryPrefetchWindow(photos,selected,visibleIds) as ViewerPhoto[];
 const signature=JSON.stringify(wanted.map(fullPhotoCacheKey));
 const cache=useRef(new Map<string,string>()),errors=useRef(new Set<string>()),[,render]=useState(0),[revision,setRevision]=useState(0);
 useEffect(()=>()=>{for(const u of cache.current.values())URL.revokeObjectURL(u);cache.current.clear();errors.current.clear()},[]);
 useEffect(()=>{
  const controller=new AbortController(),wantedKeys=new Set(wanted.map(fullPhotoCacheKey));
  for(const [key,url] of cache.current)if(!wantedKeys.has(key)){URL.revokeObjectURL(url);cache.current.delete(key);}
  for(const key of errors.current)if(!wantedKeys.has(key))errors.current.delete(key);
  render(n=>n+1);
  // Sequential requests; the selected image always has priority.
  void(async()=>{
   for(const p of wanted){
    if(controller.signal.aborted)break;
    const key=fullPhotoCacheKey(p);if(cache.current.has(key))continue;
    let url:string|undefined;
    const request=new AbortController(),cancel=()=>request.abort();
    controller.signal.addEventListener("abort",cancel,{once:true});
    const timeout=setTimeout(cancel,25000);
    try{
     const r=await fetch(photoReadPath(p.jobId,p.addressId,p.id,"full",Boolean(p.trashedAt)),{credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:request.signal});
     if(!r.ok)throw Error("PHOTO_READ_FAILED");
     const blob=await r.blob();if(blob.type!==p.mimeType||blob.size!==p.byteSize)throw Error("PHOTO_READ_INVALID");
     url=URL.createObjectURL(blob);
     const img=new Image();img.src=url;
     await Promise.race([img.decode(),new Promise((_,reject)=>{if(request.signal.aborted)reject(Error("PHOTO_READ_TIMEOUT"));else request.signal.addEventListener("abort",()=>reject(Error("PHOTO_READ_TIMEOUT")),{once:true});})]);
     if(request.signal.aborted||controller.signal.aborted)throw Error("PHOTO_READ_TIMEOUT");
     if(img.naturalWidth!==p.width||img.naturalHeight!==p.height)throw Error("PHOTO_READ_INVALID");
     cache.current.set(key,url);url=undefined;errors.current.delete(key);render(n=>n+1);
    }catch{if(url)URL.revokeObjectURL(url);if(!controller.signal.aborted){errors.current.add(key);render(n=>n+1);}}
    finally{clearTimeout(timeout);controller.signal.removeEventListener("abort",cancel);}
   }
  })();
  return()=>controller.abort();
 },[signature,revision]);
 const key=selected?fullPhotoCacheKey(selected):"";
 const allowed=wanted.some(p=>fullPhotoCacheKey(p)===key);
 function retry(){if(!allowed)return;const url=cache.current.get(key);if(url)URL.revokeObjectURL(url);cache.current.delete(key);errors.current.delete(key);setRevision(n=>n+1);}
 return {fullUrl:allowed?cache.current.get(key):undefined,failed:allowed&&errors.current.has(key),retry};
}
