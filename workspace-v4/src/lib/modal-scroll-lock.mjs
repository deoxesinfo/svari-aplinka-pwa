// Page scroll stays frozen while the last visible modal is open. Custom drawers
// and Radix portals share the same lock; do not mutate Radix's inline styles.
export function installModalScrollLock(doc,win){
 const root=doc.documentElement;
 const selector='[role="dialog"],[role="alertdialog"],[aria-modal="true"]';
 let top=null,saved=null,frame=0,dead=false,blocked=[],touch=null;
 const visible=el=>el.isConnected&&el.getAttribute("data-state")!=="closed"&&el.getClientRects().length>0&&win.getComputedStyle(el).visibility!=="hidden";
 function z(el){let max=0;for(let p=el;p&&p!==doc.body;p=p.parentElement){const v=Number(win.getComputedStyle(p).zIndex);if(Number.isFinite(v))max=Math.max(max,v);}return max;}
 function clearInert(){for(const el of blocked)el.inert=false;blocked=[];}
 function restrictCustom(el){
  clearInert();
  if(!el?.hasAttribute("data-sa-custom-modal"))return;
  for(let p=el;p&&p!==doc.body;p=p.parentElement){const parent=p.parentElement;if(!parent)break;for(const sibling of parent.children){if(sibling!==p&&!sibling.inert&&!sibling.matches("script,style,link")){sibling.inert=true;blocked.push(sibling);}}}
 }
 function reconcile(){
  if(dead)return;
  const list=[...doc.querySelectorAll(selector)].filter(visible).sort((a,b)=>z(a)-z(b));
  const next=list.at(-1)??null;
  if(next!==top){top=next;restrictCustom(top);}
  if(top){
   if(frame){win.cancelAnimationFrame(frame);frame=0;}
   if(!saved){saved={x:win.scrollX,y:win.scrollY};root.style.setProperty("--sa-scroll-top",String(-saved.y)+"px");root.style.setProperty("--sa-scroll-left",String(-saved.x)+"px");root.style.setProperty("--sa-scroll-gap",String(Math.max(0,win.innerWidth-root.clientWidth))+"px");root.classList.add("sa-modal-locked");}
  }else if(saved){
   const position=saved;saved=null;root.classList.remove("sa-modal-locked");root.style.removeProperty("--sa-scroll-top");root.style.removeProperty("--sa-scroll-left");root.style.removeProperty("--sa-scroll-gap");win.scrollTo(position.x,position.y);
   frame=win.requestAnimationFrame(()=>{frame=0;if(!top&&!saved)win.scrollTo(position.x,position.y);});
  }
 }
 function panel(){return top?.querySelector("[data-sa-modal-panel]")??top;}
 function inside(target){const p=panel();return p&&target instanceof win.Node&&p.contains(target);}
 function scrollable(target,dx,dy){const p=panel();for(let el=target instanceof win.Element?target:target?.parentElement;el&&p?.contains(el);el=el.parentElement){const style=win.getComputedStyle(el);if(style.touchAction==="none")return true;const vertical=Math.abs(dy)>=Math.abs(dx);const pos=vertical?el.scrollTop:el.scrollLeft,range=vertical?el.scrollHeight-el.clientHeight:el.scrollWidth-el.clientWidth,delta=vertical?dy:dx;const overflow=vertical?style.overflowY:style.overflowX;if(/auto|scroll/.test(overflow)&&range>1&&((delta<0&&pos>0)||(delta>0&&pos<range-1)))return true;}return false;}
 const start=e=>{touch=e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null;};
 const move=e=>{if(!top)return;if(!inside(e.target)){if(e.cancelable)e.preventDefault();return;}if(e.touches.length!==1||!touch)return;const t=e.touches[0],dx=touch.x-t.clientX,dy=touch.y-t.clientY;touch={x:t.clientX,y:t.clientY};if(!scrollable(e.target,dx,dy)&&e.cancelable)e.preventDefault();};
 const wheel=e=>{if(top&&(!inside(e.target)||!scrollable(e.target,e.deltaX,e.deltaY))&&e.cancelable)e.preventDefault();};
 const focus=e=>{if(top?.hasAttribute("data-sa-custom-modal")&&!inside(e.target)){const p=panel(),target=p?.querySelector("button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex='0']");target?.focus({preventScroll:true});}};
 const observer=new win.MutationObserver(reconcile);observer.observe(doc.body,{subtree:true,childList:true,attributes:true,attributeFilter:["role","aria-modal","data-state","hidden","style","class"]});
 doc.addEventListener("touchstart",start,{capture:true,passive:true});doc.addEventListener("touchmove",move,{capture:true,passive:false});doc.addEventListener("wheel",wheel,{capture:true,passive:false});doc.addEventListener("focusin",focus,true);win.addEventListener("resize",reconcile);reconcile();
 return ()=>{observer.disconnect();doc.removeEventListener("touchstart",start,true);doc.removeEventListener("touchmove",move,true);doc.removeEventListener("wheel",wheel,true);doc.removeEventListener("focusin",focus,true);win.removeEventListener("resize",reconcile);top=null;clearInert();if(saved){root.classList.remove("sa-modal-locked");root.style.removeProperty("--sa-scroll-top");root.style.removeProperty("--sa-scroll-left");root.style.removeProperty("--sa-scroll-gap");win.scrollTo(saved.x,saved.y);saved=null;}if(frame)win.cancelAnimationFrame(frame);dead=true;};
}
