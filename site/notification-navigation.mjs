// Strictly allow known same-origin notification destinations. No arbitrary URL or account switch.
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
export function notificationRoute(path){
 if(typeof path!=="string"||path.length>300||!path.startsWith("/workspace/#/")||/[\s\\]/.test(path))return null;
 const route=path.slice("/workspace/#".length),[name,query,...rest]=route.split("?");
 if(rest.length||name.includes("#"))return null;
 const q=new URLSearchParams(query??"");
 if([...q.keys()].some(k=>q.getAll(k).length!==1))return null;
 const keys=[...q.keys()].sort().join(",");
 if(name==="/paskyra"&&keys==="")return route;
 if(name==="/darbuotojai"&&keys==="skelbimai,skelbimas"&&q.get("skelbimai")==="1"&&uuid.test(q.get("skelbimas")??""))return route;
 if(name==="/pranesimai"&&(keys==="message,tab"||keys==="message,receipt,tab")&&["gauti","issiusti"].includes(q.get("tab"))&&uuid.test(q.get("message")??"")&&(!q.has("receipt")||uuid.test(q.get("receipt")??"")))return route;
 if(/^\/inventorius\/(automobiliai|irankiai|priemones)$/.test(name)&&(keys===""||keys==="itemId"&&uuid.test(q.get("itemId")??"")))return route;
 if(/^\/darbai\/[a-f0-9-]+$/i.test(name)&&keys===""&&uuid.test(name.split("/").at(-1)))return route;
 return null;
}

 // Login continuation is a fragment only, not a credential, authority, API request or arbitrary redirect.
 // Activation and password reset keep their separate one-time token contract.
export function loginRedirectForNotification(hash){
 const path=typeof hash==="string"?"/workspace/"+hash:"";
 return notificationRoute(path)?"/#notification="+encodeURIComponent(path):"/";
}
export function notificationWorkspaceAfterLogin(hash){
 if(typeof hash!=="string"||hash.length>1000||!hash.startsWith("#notification="))return null;
 const q=new URLSearchParams(hash.slice(1));
 if([...q.keys()].length!==1||q.getAll("notification").length!==1)return null;
 const path=q.get("notification");
 const route=notificationRoute(path);
 return route?"/workspace/#"+route:null;
}
