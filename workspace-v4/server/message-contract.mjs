// No tenant or recipient identity may be selected by a request except explicitly chosen recipient IDs for admin send.
import {isQuickKind} from "../src/lib/quick-replies.mjs";
export const messageId=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
const object=v=>!!v&&typeof v==="object"&&!Array.isArray(v);
const exact=(v,keys)=>Object.keys(v).sort().join(",")===[...keys].sort().join(",");
export function messageCommand(v){
 if(!object(v)||typeof v.action!=="string")throw Error("MESSAGE_INVALID");
 if(v.action==="send"){
  if(!exact(v,["action","requestId","title","body","kind","recipients","sendAt"])||!messageId(v.requestId)||typeof v.title!=="string"||typeof v.body!=="string"||!["info","read","response"].includes(v.kind)&&!isQuickKind(v.kind)||!Array.isArray(v.recipients)||v.recipients.length<1||v.recipients.length>50||!v.recipients.every(messageId)||new Set(v.recipients).size!==v.recipients.length)throw Error("MESSAGE_INVALID");
  const title=v.title.trim(),body=v.body.trim();if(!title||title.length>120||!body||body.length>2000)throw Error("MESSAGE_INVALID");
  if(v.sendAt!==null&&(typeof v.sendAt!=="string"||!Number.isFinite(Date.parse(v.sendAt))||new Date(v.sendAt).toISOString()!==v.sendAt))throw Error("MESSAGE_INVALID");
  return {...v,title,body};
 }
 if(["hide_sent","restore_sent","purge_sent"].includes(v.action)&&exact(v,v.action==="purge_sent"?["action","ids","confirmed"]:["action","ids"])&&(v.action!=="purge_sent"||v.confirmed===true)&&Array.isArray(v.ids)&&v.ids.length>=1&&v.ids.length<=100&&v.ids.every(messageId)&&new Set(v.ids).size===v.ids.length)return v;
 if(v.action==="purge_received"&&exact(v,["action","ids","confirmed"])&&v.confirmed===true&&Array.isArray(v.ids)&&v.ids.length>=1&&v.ids.length<=50&&v.ids.every(messageId)&&new Set(v.ids).size===v.ids.length)return v;
 if(!messageId(v.id))throw Error("MESSAGE_INVALID");
 if(v.action==="thread_reply"&&exact(v,["action","id","side","requestId","text"])&&messageId(v.requestId)&&["sender","recipient"].includes(v.side)&&typeof v.text==="string"&&v.text.trim().length>0&&v.text.trim().length<=300)return {...v,text:v.text.trim()};
 if(v.action==="thread_read"&&exact(v,["action","id","side","ids"])&&["sender","recipient"].includes(v.side)&&Array.isArray(v.ids)&&v.ids.length>=1&&v.ids.length<=4&&v.ids.every(messageId)&&new Set(v.ids).size===v.ids.length)return v;
 if(v.action==="quick_answer"&&exact(v,["action","id","kind","answer"])&&isQuickKind(v.kind)&&["yes","no"].includes(v.answer))return v;
 if(v.action==="ack"&&exact(v,["action","id","response"])&&[null,"sutinku","nesutinku"].includes(v.response))return v;
 if(v.action==="reply"&&exact(v,["action","id","text"])&&typeof v.text==="string"&&v.text.trim().length>0&&v.text.trim().length<=300)return {...v,text:v.text.trim()};
 if(v.action==="hide"&&exact(v,["action","id","hide"])&&typeof v.hide==="boolean")return v;
 if(v.action==="purge"&&exact(v,["action","id","confirmed"])&&v.confirmed===true)return v;
 throw Error("MESSAGE_INVALID");
}
export function messageReadQuery(params){
 if(!Array.isArray(params)||!params.length||params.length>2||new Set(params.map(p=>p[0])).size!==params.length)throw Error("MESSAGE_QUERY_INVALID");
 const q=Object.fromEntries(params);
 if(!["recipients","participants","outbox","inbox","unread_count"].includes(q.action)||!exact(q,q.action==="inbox"||q.action==="outbox"&&q.view!==undefined?["action","view"]:["action"])||q.action==="inbox"&&!["gauti","trash"].includes(q.view)||q.action==="outbox"&&q.view!==undefined&&!["sent","trash"].includes(q.view))throw Error("MESSAGE_QUERY_INVALID");
 return q;
}
