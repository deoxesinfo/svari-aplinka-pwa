// Each mounted consumer owns one idempotent release. Only 0↔1 transitions notify.
export function createReadDemand(onActive){
 let count=0;
 return {subscribe(){
  if(++count===1)onActive(true);
  let live=true;
  return ()=>{if(!live)return;live=false;if(--count===0)onActive(false);};
 }};
}
