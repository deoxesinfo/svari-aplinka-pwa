import {useEffect,useRef,useState} from "react";
// Observe only mounted gallery cards. Debounce scroll transitions to avoid repeated R2 reads.
export function useGalleryViewport(ids:string[]){
 const grid=useRef<HTMLDivElement>(null),[visibleIds,setVisibleIds]=useState<string[]>([]);
 const signature=JSON.stringify(ids);
 useEffect(()=>{
  const root=grid.current;if(!root||typeof IntersectionObserver==="undefined")return;
  let alive=true,timer:ReturnType<typeof setTimeout>|undefined;const visible=new Set<string>();
  const observer=new IntersectionObserver(entries=>{
   for(const e of entries){const id=(e.target as HTMLElement).dataset.photoId;if(id){if(e.isIntersecting)visible.add(id);else visible.delete(id);}}
   clearTimeout(timer);timer=setTimeout(()=>{if(alive)setVisibleIds([...visible]);},120);
  },{threshold:0.1});
  root.querySelectorAll("[data-photo-id]").forEach(el=>observer.observe(el));
  return()=>{alive=false;clearTimeout(timer);observer.disconnect();};
 },[signature]);
 return {grid,visibleIds};
}
