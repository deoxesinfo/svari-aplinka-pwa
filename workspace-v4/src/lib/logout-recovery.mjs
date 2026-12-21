// Exactly one logout POST and one authoritative access readback. Never auto-replay.
// Only fixed, non-sensitive diagnostic codes may reach the UI.
const codes=new Set(["ORIGIN_DENIED","BODY_NOT_ALLOWED","METHOD_NOT_ALLOWED","D1_BINDING_MISSING","SESSION_REVOCATION_FAILED","LOGIN_REQUIRED","ACCESS_UNAVAILABLE","NOT_FOUND"]);
const safeStatus=r=>Number.isInteger(r?.status)&&r.status>=100&&r.status<=599?r.status:null;
const safeCode=value=>codes.has(value?.code)?value.code:"UNEXPECTED_RESPONSE";
export async function confirmedLogout(post,read){
 let acknowledged=false,postStatus=null,postCode="NETWORK_UNCONFIRMED",status=null,accessCode="NETWORK_UNCONFIRMED";
 try{
  const response=await post();postStatus=safeStatus(response);postCode="UNEXPECTED_RESPONSE";
  const value=await response.json();acknowledged=response.ok===true&&value?.ok===true;
  postCode=acknowledged?"OK":safeCode(value);
 }catch{}
 let ok=false;
 // Even when the response was lost, verify whether the existing session is now inaccessible.
 try{
  const check=await read();status=safeStatus(check);accessCode="UNEXPECTED_RESPONSE";
  if(status===200)accessCode="ACCESS_STILL_ACTIVE";
  else{
   const value=await check.json();accessCode=safeCode(value);
   ok=status===401&&value?.ok===false&&value.code==="LOGIN_REQUIRED";
  }
 }catch{}
 return {ok,acknowledged,status,postStatus,postCode,accessCode};
}
