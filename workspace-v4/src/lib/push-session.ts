// Only re-associate an already opted-in browser subscription with its current authenticated session.
// Never create a new subscription or request notification permission automatically.
async function existing(){try{return await (await navigator.serviceWorker?.getRegistration("/"))?.pushManager.getSubscription()??null;}catch{return null;}}
export async function disconnectLocalPush(){const sub=await existing();if(sub)await sub.unsubscribe().catch(()=>false);}
export async function rebindExistingPush(allowed:boolean){
 const sub=await existing();if(!sub)return;
 if(!allowed){await sub.unsubscribe().catch(()=>false);return;}
 const d=sub.toJSON();if(!d.keys?.p256dh||!d.keys?.auth)return;
 const c=new AbortController(),t=setTimeout(()=>c.abort(),12000);
 try{const r=await fetch("/api/workspace/push-devices",{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:c.signal,headers:{"content-type":"application/json"},body:JSON.stringify({action:"rebind",endpoint:d.endpoint,p256dh:d.keys.p256dh,auth:d.keys.auth})});
  // Cross-account or revoked registration must not receive notifications in this browser.
  if([403,409].includes(r.status))await sub.unsubscribe().catch(()=>false);
 }catch{/* no retries; the server keeps the existing subscription and its ownership guards */}finally{clearTimeout(t);}
}
