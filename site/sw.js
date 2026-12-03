// P1: shell only; no caches or API interception.
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));

self.addEventListener("push",event=>{let p;try{p=event.data?.json()}catch{return;}if(!p||p.kind!=="ad-reminder"||typeof p.title!=="string"||typeof p.tag!=="string"||!/^[a-f0-9-]{36}:\d+$/.test(p.tag))return;event.waitUntil(self.registration.showNotification("Švari Aplinka",{body:p.title.slice(0,180),tag:"sa-ad-"+p.tag,icon:"/icon.svg",data:{path:"/workspace/#/darbuotojai?skelbimai=1"}}));});
self.addEventListener("notificationclick",event=>{if(!event.notification.tag.startsWith("sa-ad-"))return;event.notification.close();const path="/workspace/#/darbuotojai?skelbimai=1";event.waitUntil((async()=>{const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});const c=windows.find(x=>new URL(x.url).origin===self.location.origin&&new URL(x.url).pathname.startsWith("/workspace"));if(c){await c.navigate(path);await c.focus();}else await self.clients.openWindow(path);})());});
