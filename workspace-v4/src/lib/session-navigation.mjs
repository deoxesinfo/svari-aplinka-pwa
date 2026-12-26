// A bounded, account-owned navigation trail. No persistence or business data.
export const NAVIGATION_LIMIT=30;
export function createNavigationTrail(initial,limit=NAVIGATION_LIMIT){
 const position=loc=>Number.isSafeInteger(loc?.state?.__TSR_index)?loc.state.__TSR_index:null;
 const key=loc=>loc?.state?.__TSR_key??loc?.state?.key??null;
 const make=loc=>({index:position(loc),key:key(loc),href:loc.href,values:new Map(),scroll:0});
 let entries=[make(initial)],cursor=0;
 const current=()=>entries[cursor];
 return {
  current,
  visit(loc,action){
   const index=position(loc),id=key(loc),old=current();
   if(old.index===index&&old.key===id&&old.href===loc.href)return old;
   const known=entries.findIndex(e=>e.index===index&&e.key===id&&e.href===loc.href);
   if(known>=0){cursor=known;return current();}
   // Only follow entries created during this authenticated app session.
   if(action==="REPLACE"||index!==null&&index===old.index){
    entries[cursor]=make(loc);
   }else if(action==="PUSH"||index!==null&&old.index!==null&&index===old.index+1){
    entries=entries.slice(0,cursor+1);entries.push(make(loc));
    if(entries.length>limit)entries.shift();cursor=entries.length-1;
   }else{entries=[make(loc)];cursor=0;}
   return current();
  },
  canBack:()=>cursor>0,
  canForward:()=>cursor<entries.length-1,
  size:()=>entries.length
 };
}
