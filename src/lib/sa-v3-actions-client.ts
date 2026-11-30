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
