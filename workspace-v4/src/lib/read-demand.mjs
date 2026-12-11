// Each mounted consumer owns one idempotent release. Only 0↔1 transitions notify.
export function createReadDemand(onActive){
 let count=0;
 return {subscribe(){
  if(++count===1)onActive(true);
  let live=true;
  return ()=>{if(!live)return;live=false;if(--count===0)onActive(false);};
 }};
}

// In-memory, same session only. Invalidate on a known mutation even without consumers.
export const PHOTO_COUNT_FRESH_MS=30000;
export function createPhotoCountFreshness(){
 let version=0,verifiedAt=null;
 return {
  begin:()=>version,
  invalidate(){version++;verifiedAt=null;},
  accept(ticket,now){if(ticket!==version||!Number.isFinite(now))return false;verifiedAt=now;return true;},
  reusable(now){return verifiedAt!==null&&Number.isFinite(now)&&now>=verifiedAt&&now-verifiedAt<PHOTO_COUNT_FRESH_MS;}
 };
}
