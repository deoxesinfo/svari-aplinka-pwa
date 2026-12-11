// Exactly one logout POST and one authoritative access readback. Never auto-replay.
export async function confirmedLogout(post,read){
 let acknowledged=false;
 try{const response=await post();acknowledged=response.ok===true&&(await response.json()).ok===true;}catch{}
 // Even when the response was lost, verify whether the existing session is now inaccessible.
 try{const check=await read();if(check.status!==401)return {ok:false,acknowledged,status:check.status};const value=await check.json();return {ok:value?.ok===false&&value.code==="LOGIN_REQUIRED",acknowledged,status:check.status};}
 catch{return {ok:false,acknowledged,status:null};}
}
