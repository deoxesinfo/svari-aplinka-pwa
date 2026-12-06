// Shared foreground observer: bounded writes, no speculative read receipts.
export const READ_DWELL_MS=800;
export function visibleReadTarget(el,doc,win){
 const standalone=win.matchMedia?.("(display-mode: standalone)")?.matches||win.navigator?.standalone===true;
 if(doc.visibilityState!=="visible"||(!doc.hasFocus()&&!standalone)||doc.documentElement.classList.contains("sa-modal-locked")||!el.isConnected)return false;
 const r=el.getBoundingClientRect(),width=Math.min(win.innerWidth,doc.documentElement.clientWidth),height=Math.min(win.innerHeight,doc.documentElement.clientHeight);
 const l=Math.max(0,r.left),t=Math.max(0,r.top),right=Math.min(width,r.right),bottom=Math.min(height,r.bottom);
 if(r.width<=0||r.height<=0||right-l<r.width*.5||bottom-t<Math.min(r.height*.6,96))return false;
 // Hit testing excludes sticky navigation, overlays, offscreen and clipped content.
 const x=(l+right)/2;
 return [.25,.5,.75].filter(f=>{const hit=doc.elementFromPoint(x,t+(bottom-t)*f);return hit&&el.contains(hit);}).length>=2;
}
export function createVisibleReadObserver(doc,win){
 const jobs=new Map(),visible=new Set();let timer=null,active=0,stopped=false;
 const observer=new win.IntersectionObserver(entries=>{for(const e of entries){if(e.isIntersecting)visible.add(e.target);else {visible.delete(e.target);const job=jobs.get(e.target);if(job)job.since=null;}}},{threshold:0});
 function reset(){for(const j of jobs.values())j.since=null;}
 function tick(){
  if(stopped)return;
  const now=Date.now();
  for(const el of visible){
   const j=jobs.get(el);if(!j||j.done||j.pending)continue;
   if(!visibleReadTarget(el,doc,win)){j.since=null;continue;}
   if(j.since===null){j.since=now;continue;}
   if(active>=2||now<j.retryAt||now-j.since<READ_DWELL_MS)continue;
   j.pending=true;active++;
   Promise.resolve().then(()=>{if(stopped||jobs.get(el)!==j||!visibleReadTarget(el,doc,win))return false;return j.run();}).then(ok=>{if(ok===false){j.since=null;j.retryAt=Date.now()+15000;}else {j.done=true;observer.unobserve(el);visible.delete(el);}}).catch(()=>{j.since=null;j.retryAt=Date.now()+15000;}).finally(()=>{j.pending=false;active--;});
  }
 }
 function watch(el,run){
  const job={run,since:null,retryAt:0,pending:false,done:false};jobs.set(el,job);observer.observe(el);
  if(timer===null)timer=win.setInterval(tick,400);
  return ()=>{if(jobs.get(el)!==job)return;jobs.delete(el);visible.delete(el);observer.unobserve(el);if(!jobs.size&&timer!==null){win.clearInterval(timer);timer=null;}};
 }
 doc.addEventListener("visibilitychange",reset);win.addEventListener("blur",reset);win.addEventListener("focus",reset);
 return {watch,dispose(){stopped=true;observer.disconnect();jobs.clear();visible.clear();if(timer!==null)win.clearInterval(timer);doc.removeEventListener("visibilitychange",reset);win.removeEventListener("blur",reset);win.removeEventListener("focus",reset);}};
}
let shared;
export function watchVisibleRead(el,run){if(typeof window==="undefined"||!window.IntersectionObserver)return ()=>{};shared??=createVisibleReadObserver(document,window);return shared.watch(el,run);}
