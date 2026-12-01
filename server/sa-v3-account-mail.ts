import { sha256, type D1Binding } from "./sa-v3-access.ts";
import { ELIGIBLE_TOKEN_SQL } from "./sa-v3-account-redemption.ts";
import type { TokenPurpose } from "./sa-v3-account-tokens.ts";
export interface AccountMailConfig { enabled?:string; apiKey?:string; from?:string; appOrigin?:string; verifiedOrigin?:string; verifiedSender?:string; linkActivation?:boolean }
type Delivery = {ok:true;providerId:string;accepted:true}|{ok:false;code:string};
const EMAIL=/^[^\s@\x00-\x1f\x7f]+@[^\s@\x00-\x1f\x7f]+\.[^\s@\x00-\x1f\x7f]+$/;
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
/** Trusted configuration only. No raw token in server-request URL, no request-supplied recipient,
 * no automatic retries. Provider acceptance is not delivery confirmation.
 * Keep disabled until actual sender/domain and environment are separately verified.
 */
export async function sendAccountTokenEmail(db:D1Binding|undefined,config:AccountMailConfig,purpose:TokenPurpose,tokenId:string,token:string):Promise<Delivery>{
 if(!db||config?.enabled!=="true"||typeof config.apiKey!=="string"||!config.apiKey.startsWith("re_")||typeof config.from!=="string"||!EMAIL.test(config.from)||config.from!==config.verifiedSender||!config.appOrigin||config.appOrigin!==config.verifiedOrigin||!UUID.test(tokenId)||typeof token!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(token)||!["invite","reset_password"].includes(purpose))return {ok:false,code:"MAIL_DISABLED"};
 try{
  const origin=new URL(config.appOrigin);
  if(origin.protocol!=="https:"||origin.origin!==config.appOrigin||origin.username||origin.password)return {ok:false,code:"MAIL_CONFIG_INVALID"};
  const row=await db.prepare(ELIGIBLE_TOKEN_SQL).bind(await sha256(token),purpose).first<{id:string;email:string}>();
  if(!row||row.id!==tokenId||typeof row.email!=="string"||row.email.length>254||!EMAIL.test(row.email))return {ok:false,code:"MAIL_TARGET_INVALID"};
  const invite=purpose==="invite";
  const link=origin.origin+(invite?"/account/activate":"/account/reset");
  const oneClick=invite&&config.linkActivation===true;
  const subject=invite?"Švari Aplinka – paskyros aktyvavimas":"Švari Aplinka – slaptažodžio atkūrimas";
  const body=(invite?"Gavote kvietimą aktyvuoti Švari Aplinka paskyrą.":"Gavote prašymą atkurti Švari Aplinka slaptažodį.")+"\n\nAtidarykite: "+link+(oneClick?"#token="+token:"\nVienkartinis kodas: "+token)+"\n\n"+(invite?"Kodas galioja iki 24 valandų.":"Kodas galioja iki 30 minučių.")+" Jei to nesitikėjote, ignoruokite šį laišką. Kodo niekam neperduokite.";
  const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{authorization:"Bearer "+config.apiKey,"content-type":"application/json","Idempotency-Key":"sa-v3/account-token/"+tokenId},body:JSON.stringify({from:config.from,to:[row.email],subject,text:body}),redirect:"error",signal:AbortSignal.timeout(10000)});
  if(!response.ok)return {ok:false,code:"MAIL_PROVIDER_NOT_CONFIRMED"};
  const data=await response.json().catch(()=>null);
  if(typeof data?.id!=="string"||!UUID.test(data.id))return {ok:false,code:"MAIL_PROVIDER_NOT_CONFIRMED"};
  return {ok:true,providerId:data.id,accepted:true};
 }catch{return {ok:false,code:"MAIL_PROVIDER_NOT_CONFIRMED"};}
}
