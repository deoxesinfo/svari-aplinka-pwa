import {useEffect,useState} from "react";
export function useUnreadMessages(org:string,enabled:boolean){
 const [count,setCount]=useState<{total:number;incoming:number;sent:number}|null>(null);
 useEffect(()=>{setCount(null);if(!enabled||!org)return;let active=true,controller:AbortController|null=null,queued=false;
 const refresh=async()=>{if(!active||document.visibilityState!=="visible")return;if(controller){queued=true;return;}const c=new AbortController();controller=c;const timer=setTimeout(()=>c.abort(),10000);
 try{const r=await fetch("/api/workspace/messages?action=unread_count",{credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:c.signal});const v=await r.json();if(!r.ok||v?.ok!==true||v.organizationId!==org||[v.count,v.incoming,v.sent].some(n=>!Number.isSafeInteger(n)||n<0)||v.count!==v.incoming+v.sent)throw Error("COUNT_UNCONFIRMED");if(active&&!c.signal.aborted&&!queued)setCount({total:v.count,incoming:v.incoming,sent:v.sent});}
 catch{ /* Retain last verified count for this keyed account during a transient error. */ }finally{clearTimeout(timer);if(controller===c)controller=null;if(active&&queued){queued=false;void refresh();}}};
 void refresh();const t=setInterval(refresh,15000);window.addEventListener("focus",refresh);window.addEventListener("sa-message-updated",refresh);document.addEventListener("visibilitychange",refresh);
 return()=>{active=false;controller?.abort();clearInterval(t);window.removeEventListener("focus",refresh);window.removeEventListener("sa-message-updated",refresh);document.removeEventListener("visibilitychange",refresh);};},[org,enabled]);
 return count;
}
export function UnreadBadge({count,overlay=false}:{count:number|null;overlay?:boolean}){
 if(count===null||count===0)return null;return <span aria-label={count+" neperskaitytų pranešimų"} className={(overlay?"absolute -right-0.5 -top-0.5 ":"")+"inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-sidebar-primary px-1.5 py-0.5 text-[10px] font-bold leading-none text-sidebar-primary-foreground"}>{count>99?"99+":count}</span>;
}
