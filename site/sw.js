// No API interception or caching. Fixed, validated same-origin notification destinations.
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
const uuid=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
function notification(p){if(!p)return null;
 if(p.kind==="test"&&uuid(p.tag))return {body:"Bandomasis ŠA pranešimas",tag:"sa-test-"+p.tag,path:"/workspace/#/paskyra"};
 if(p.kind==="ad-reminder"&&typeof p.tag==="string"){const [id,rev]=p.tag.split(":");if(uuid(id)&&/^\d+$/.test(rev))return {body:"Laikas atnaujinti skelbimą",tag:"sa-ad-"+p.tag,path:"/workspace/#/darbuotojai?skelbimai=1&skelbimas="+id};}
 if(p.kind==="message-thread"&&uuid(p.messageId)&&uuid(p.receiptId)&&uuid(p.eventId)&&["gauti","issiusti"].includes(p.tab))return {body:"Gautas atsakymas į ŠA pranešimą",tag:"sa-thread-"+p.eventId,path:"/workspace/#/pranesimai?tab="+p.tab+"&message="+p.messageId+"&receipt="+p.receiptId};
 if(["message","message-reply"].includes(p.kind)&&uuid(p.messageId)&&uuid(p.receiptId)){const reply=p.kind==="message-reply";return {body:reply?"Gautas atsakymas į ŠA pranešimą":"Gavote naują ŠA pranešimą",tag:"sa-"+p.kind+"-"+p.receiptId,path:"/workspace/#/pranesimai?tab="+(reply?"issiusti":"gauti")+"&message="+p.messageId+(reply?"&receipt="+p.receiptId:"")};}
 return null;}
self.addEventListener("push",event=>{let p;try{p=notification(event.data?.json())}catch{return;}if(!p)return;event.waitUntil(self.registration.showNotification("Švari Aplinka",{body:p.body,tag:p.tag,icon:"/icon.svg",data:{payload:event.data.json()}}));});
self.addEventListener("notificationclick",event=>{const p=notification(event.notification.data?.payload);if(!p||event.notification.tag!==p.tag)return;event.notification.close();const path=p.path;event.waitUntil((async()=>{const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});const c=windows.find(x=>new URL(x.url).origin===self.location.origin&&new URL(x.url).pathname+new URL(x.url).hash===path);if(c)await c.focus();else await self.clients.openWindow(path);})());});
