// Shared staged WEB/PWA transport. No automatic retries or fallback to Supabase.
export type V3Action =
 | {action:'core.create';collection:'addresses'|'people'|'jobs';data:Record<string,unknown>}
 | {action:'core.edit';collection:'addresses'|'people'|'jobs';id:string;version:string;data:Record<string,unknown>}
 | {action:'job.lifecycle';id:string;operation:'archive'|'restore'|'delete'|'restoreDeleted';confirmed?:boolean}
 | {action:'address.lifecycle';id:string;operation:'archive'|'restore'|'delete';confirmed?:boolean}
 | {action:'account.admin';data:Record<string,unknown>}
 | {action:'message.change';id:string;operation:'mark'|'ack'|'hide'|'reply';value?:unknown}
 | {action:'push.subscription';operation:'register'|'revoke'|'status';data:Record<string,unknown>}
 | {action:'photo.trash';id:string;operation:'trash'|'restore';confirmed?:boolean};
export async function callV3Action(org:string,action:V3Action):Promise<Record<string,unknown>>{
 const response=await fetch('/api/v3/actions',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'content-type':'application/json','x-organization-id':org},body:JSON.stringify(action)});
 const data:unknown=await response.json();
 if(!response.ok||!data||typeof data!=='object'||Array.isArray(data)||(data as Record<string,unknown>)['ok']!==true)throw Error('Veiksmas nepatvirtintas (HTTP '+response.status+'). Patikrinkite būseną prieš kartodami.');
 return data as Record<string,unknown>;
}

const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const MODULES=['overview','calendar','jobs','addresses','people','messages','analytics','photos','storage','inspections','changes','history','account','settings'] as const;
type PermissionMap=Partial<Record<typeof MODULES[number],'none'|'view'|'edit'>>;
export type V3ManagedAccount={userId:string;email:string;displayName:string;role:'admin'|'manager'|'worker';active:boolean;confirmed:boolean;createdAt:string;invitedAt:string|null;suspendedAt?:string|null;awaitingPassword?:boolean;permissions:PermissionMap};
type AccountResult={ok:true;accounts?:V3ManagedAccount[];invited?:false};
const object=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
function validAccount(v:unknown):v is V3ManagedAccount{
 if(!object(v))return false;
 const p=v['permissions'];
 return typeof v['userId']==='string'&&UUID.test(v['userId'])&&typeof v['email']==='string'&&typeof v['displayName']==='string'&&['admin','manager','worker'].includes(String(v['role']))&&typeof v['role']==='string'&&typeof v['active']==='boolean'&&typeof v['confirmed']==='boolean'&&typeof v['createdAt']==='string'&&(v['invitedAt']===null||typeof v['invitedAt']==='string')&&(v['suspendedAt']==null||typeof v['suspendedAt']==='string')&&(v['awaitingPassword']===undefined||typeof v['awaitingPassword']==='boolean')&&object(p)&&Object.entries(p).every(([k,x])=>(MODULES as readonly string[]).includes(k)&&typeof x==='string'&&['none','view','edit'].includes(x));
}
/** Compatibility transport for the existing account screen. An invite is only
 * a pending account creation until the separately gated mail flow is ready. */
export async function invokeV3Account(org:string,action:string,extra:Record<string,unknown>={}):Promise<AccountResult>{
 if(!UUID.test(org)||!['list','invite','permissions','suspend','restore','delete'].includes(action)||Object.hasOwn(extra,'action')||Object.hasOwn(extra,'organizationId'))throw Error('Šis paskyros veiksmas dar neparengtas.');
 const op=action==='invite'?'create':action;
 const result=await callV3Action(org,{action:'account.admin',data:{...extra,action:op}});
 if(action==='list'){
  const accounts=result['accounts'];
  if(!Array.isArray(accounts)||accounts.length>100||!accounts.every(validAccount)||new Set(accounts.map(a=>a.userId)).size!==accounts.length)throw Error('Nepatvirtintas paskyrų sąrašas.');
  return {ok:true,accounts};
 }
 if(action==='invite'){
  if(result['invited']!==false||result['awaitingPassword']!==true||typeof result['userId']!=='string'||!UUID.test(result['userId']))throw Error('Paskyros sukūrimas nepatvirtintas.');
  return {ok:true,invited:false};
 }
 if(result['action']!==op)throw Error('Paskyros pakeitimas nepatvirtintas.');
 return {ok:true};
}
