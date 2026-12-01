// Deliberately only one endpoint, one POST, no cookies/body, no URL token.
export const validProbeCode=code=>typeof code==='string'&&/^[A-Za-z0-9_-]{43}$/.test(code);
export async function runProbe(code,send=fetch){
 if(!validProbeCode(code))return 'INVALID_CODE';
 try{
  const response=await send('/api/auth/probe',{method:'POST',headers:{Authorization:'Bearer '+code},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
  if(response.status===403)return 'DENIED';
  if(response.status!==200)return 'RUNTIME_UNCONFIRMED';
  const data=await response.json();
  return data&&data.ok===true&&data.kdf===true?'PASS':'RUNTIME_UNCONFIRMED';
 }catch{return 'UNREACHABLE';}
}
