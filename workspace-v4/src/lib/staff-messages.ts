import type {QuickKind} from "./quick-replies.mjs";
export type MessageKind="info"|"read"|"response"|QuickKind;
export type StaffMessage={id:string;organization_id:string;sender_id:string;title:string;body:string;kind:MessageKind;scheduled_for:string;created_at:string;};
export type ThreadSide="sender"|"recipient";
export type ThreadReply={id:string;side:ThreadSide;text:string;created_at:string;read_at:string|null;push_status?:string|null;push_code?:string|null};
export type MessageReceipt={id:string;organization_id:string;message_id:string;recipient_id:string;read_at:string|null;response:"sutinku"|"nesutinku"|null;responded_at:string|null;reply_text?:string|null;replied_at?:string|null;hidden_at?:string|null;purged_at?:string|null;sender_purged?:boolean;push_status?:string;push_code?:string|null;reply_push_status?:string;reply_push_code?:string|null;thread_replies?:ThreadReply[];};
export type InboxMessage={message:StaffMessage;receipt:MessageReceipt};
export type StaffRecipient={userId:string;name:string;role:string};
async function api(org:string,query?:Record<string,string>,body?:Record<string,unknown>){
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),20000);
 try{const r=await fetch("/api/workspace/messages"+(query?"?"+new URLSearchParams(query):""),{method:body?"POST":"GET",...(body?{headers:{"content-type":"application/json"},body:JSON.stringify(body)}:{}),signal:c.signal,credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer"});let v;try{v=await r.json();}catch{throw Error("Pranešimų serverio atsakymas nepatvirtintas ("+r.status+" · MESSAGE_INVALID_RESPONSE).");}if(!r.ok||v?.ok!==true||v.organizationId!==org){const code=typeof v?.code==="string"&&/^[A-Z_]{1,70}$/.test(v.code)?v.code:"MESSAGE_RESPONSE_UNCONFIRMED";throw Error((body?"Pranešimo veiksmas nepatvirtintas":"Pranešimų įkelti nepavyko")+" ("+r.status+" · "+code+").");}return v;}finally{clearTimeout(timer);}
}
function items<T>(v:any):T[]{if(!Array.isArray(v.items))throw Error("Pranešimų nuskaityti nepavyko");return v.items;}
export async function listStaffRecipients(org:string):Promise<StaffRecipient[]>{return items(await api(org,{action:"recipients"}));}
export async function listStaffRecipientOptions(org:string):Promise<{items:StaffRecipient[];quickRepliesAvailable:boolean}>{const v=await api(org,{action:"recipients"});return {items:items<StaffRecipient>(v),quickRepliesAvailable:v.quickRepliesAvailable===true};}
export async function listStaffParticipants(org:string):Promise<StaffRecipient[]>{return items(await api(org,{action:"participants"}));}
export async function listSentStaffMessages(org:string,view:"sent"|"trash"="sent"):Promise<{messages:StaffMessage[];receipts:MessageReceipt[]}>{const v=await api(org,{action:"outbox",view});if(!Array.isArray(v.messages)||!Array.isArray(v.receipts))throw Error("Pranešimų nuskaityti nepavyko");return {messages:v.messages,receipts:v.receipts};}
export async function listStaffInbox(org:string,view:"gauti"|"trash"="gauti"):Promise<InboxMessage[]>{return items(await api(org,{action:"inbox",view}));}
async function mutate(org:string,id:string,v:Record<string,unknown>){const r=await api(org,undefined,v);if(r.id!==id)throw Error("Pranešimo veiksmas nepatvirtintas");}
export async function sendStaffMessage(org:string,p:{requestId:string;title:string;body:string;kind:MessageKind;recipients:string[];sendAt?:string;}):Promise<string>{await mutate(org,p.requestId,{action:"send",requestId:p.requestId,title:p.title,body:p.body,kind:p.kind,recipients:p.recipients,sendAt:p.sendAt??null});return p.requestId;}
export async function acknowledgeStaffMessage(org:string,id:string,reply?:"sutinku"|"nesutinku"){await mutate(org,id,{action:"ack",id,response:reply??null});}
export async function answerQuickMessage(org:string,id:string,kind:QuickKind,answer:"yes"|"no"){await mutate(org,id,{action:"quick_answer",id,kind,answer});}
export async function replyToStaffMessage(org:string,id:string,text:string){await mutate(org,id,{action:"reply",id,text});}
export async function hideStaffMessage(org:string,id:string,hide=true){await mutate(org,id,{action:"hide",id,hide});}
export async function purgeOwnStaffMessage(org:string,id:string){await mutate(org,id,{action:"purge",id,confirmed:true});}
export async function purgeReceivedStaffMessages(org:string,ids:string[]){
 const r=await api(org,undefined,{action:"purge_received",ids,confirmed:true});
 if(!Array.isArray(r.ids)||JSON.stringify([...r.ids].sort())!==JSON.stringify([...ids].sort()))throw Error("Pašalinimas nepatvirtintas. Bandykite dar kartą.");
}

async function mutateSentStaffMessages(org:string,ids:string[],action:"hide_sent"|"restore_sent"|"purge_sent"){const r=await api(org,undefined,{action,ids,...(action==="purge_sent"?{confirmed:true}:{})});if(!Array.isArray(r.ids)||JSON.stringify([...r.ids].sort())!==JSON.stringify([...ids].sort()))throw Error("Veiksmas nepatvirtintas. Atnaujinkite sąrašą.");}
export const hideSentStaffMessages=(org:string,ids:string[])=>mutateSentStaffMessages(org,ids,"hide_sent");
export const restoreSentStaffMessages=(org:string,ids:string[])=>mutateSentStaffMessages(org,ids,"restore_sent");
export const purgeSentStaffMessages=(org:string,ids:string[])=>mutateSentStaffMessages(org,ids,"purge_sent");
export async function sendThreadReply(org:string,id:string,side:ThreadSide,requestId:string,text:string){await mutate(org,id,{action:"thread_reply",id,side,requestId,text});}
export async function readThreadReplies(org:string,id:string,side:ThreadSide,ids:string[]){await mutate(org,id,{action:"thread_read",id,side,ids});}
