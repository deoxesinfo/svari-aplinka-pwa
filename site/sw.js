// No API interception or caching. Fixed, validated same-origin notification destinations.
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
const uuid=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
function notification(p){if(!p)return null;
 if(p.kind==="smart-update"&&/^V\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(p.version))return {body:"Nauja programėlės versija",tag:"sa-update-"+p.version,path:"/workspace/#/paskyra"};
 if(p.kind==="smart-job"&&uuid(p.eventId)&&uuid(p.jobId)&&["jobs","tasks","quality"].includes(p.category))return {body:{jobs:"Paskirtas darbas",tasks:"Paskirta užduotis arba patikra",quality:"Atnaujinta valymo kokybės patikra"}[p.category],tag:"sa-smart-"+p.eventId,path:"/workspace/#/darbai/"+p.jobId};
 if(p.kind==="job-completed"&&uuid(p.eventId)&&uuid(p.jobId))return {body:"Jūsų priskirtas darbas atliktas.",tag:"sa-job-complete-"+p.eventId,path:"/workspace/#/darbai/"+p.jobId};
 if(p.kind==="inventory-reminder"&&uuid(p.eventId)&&Number.isSafeInteger(p.revision)&&p.revision>0&&["vehicle","tool","supply"].includes(p.itemKind)&&["inspection","insurance","oil","expiry","maintenance","low_stock","custom"].includes(p.reminderKind)){const label={inspection:"Techninė apžiūra",insurance:"Draudimas",oil:"Alyvos keitimas",expiry:"Galiojimas",maintenance:"Priežiūra",low_stock:"Mažas inventoriaus likutis",custom:"Inventoriaus priminimas"}[p.reminderKind];return {body:label+" · patikrinkite inventorių",tag:"sa-inventory-"+p.eventId+"-"+p.revision,path:"/workspace/#/inventorius/"+{vehicle:"automobiliai",tool:"irankiai",supply:"priemones"}[p.itemKind]+(uuid(p.itemId)?"?itemId="+p.itemId:"")};}
 if(p.kind==="test"&&uuid(p.tag))return {body:"Bandomasis ŠA pranešimas",tag:"sa-test-"+p.tag,path:"/workspace/#/paskyra"};
 if(p.kind==="ad-reminder"&&typeof p.tag==="string"){const [id,rev]=p.tag.split(":");if(uuid(id)&&/^\d+$/.test(rev))return {body:"Laikas atnaujinti skelbimą",tag:"sa-ad-"+p.tag,path:"/workspace/#/darbuotojai?skelbimai=1&skelbimas="+id};}
 if(p.kind==="message-thread"&&uuid(p.messageId)&&uuid(p.receiptId)&&uuid(p.eventId)&&["gauti","issiusti"].includes(p.tab))return {body:"Gautas atsakymas į ŠA pranešimą",tag:"sa-thread-"+p.eventId,path:"/workspace/#/pranesimai?tab="+p.tab+"&message="+p.messageId+"&receipt="+p.receiptId};
 if(["message","message-reply"].includes(p.kind)&&uuid(p.messageId)&&uuid(p.receiptId)){const reply=p.kind==="message-reply";return {body:reply?"Gautas atsakymas į ŠA pranešimą":"Gavote naują ŠA pranešimą",tag:"sa-"+p.kind+"-"+p.receiptId,path:"/workspace/#/pranesimai?tab="+(reply?"issiusti":"gauti")+"&message="+p.messageId+(reply?"&receipt="+p.receiptId:"")};}
 return null;}
self.addEventListener("push",event=>{let p;try{p=notification(event.data?.json())}catch{return;}if(!p)return;event.waitUntil(self.registration.showNotification("Švari Aplinka",{body:p.body,tag:p.tag,icon:"/icon.svg",data:{payload:event.data.json()}}));});
// Prefer the existing installed PWA window, even when it is on another route.
async function openNotificationPath(path){
 const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
 const app=windows.filter(x=>{const u=new URL(x.url);return u.origin===self.location.origin&&u.pathname.replace(/\/$/,"")==="/workspace";});
 const client=app.find(x=>x.focused)||app.find(x=>x.visibilityState==="visible")||app[0];
 if(client){
  // Focus promptly on iOS, then deliver to the existing SPA rather than rely on openWindow.
  try{await client.focus();}catch{}
  const acknowledged=await new Promise(resolve=>{
   let channel;const timer=setTimeout(()=>{channel?.port1.close();resolve(false)},800);
   try{channel=new MessageChannel();channel.port1.onmessage=e=>{if(e.data==="SA_NOTIFICATION_ACCEPTED"){clearTimeout(timer);channel.port1.close();resolve(true);}};
    client.postMessage({type:"SA_NOTIFICATION_NAVIGATE",path},[channel.port2]);
   }catch{clearTimeout(timer);channel?.port1.close();resolve(false);}
  });
  if(acknowledged)return;
  // Old application bundle or unsupported message channel: same-origin navigate fallback.
  try{const moved=await client.navigate(new URL(path,self.location.origin).href);if(moved){await moved.focus();return;}}catch{}
 }
 await self.clients.openWindow(path);
}
self.addEventListener("notificationclick",event=>{const p=notification(event.notification.data?.payload);if(!p||event.notification.tag!==p.tag)return;event.notification.close();event.waitUntil(openNotificationPath(p.path));});
