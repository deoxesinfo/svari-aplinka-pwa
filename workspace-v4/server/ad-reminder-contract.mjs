export const id=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
const keys=(v,expected)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).sort().join(",")===expected;
const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
export const nextReminder=(now,interval,reserve)=>{if(!Number.isFinite(now)||!int(interval,15,10080)||!int(reserve,0,60))throw Error("REMINDER_INVALID");return new Date(now+(interval+reserve)*60000).toISOString()};
export function pushEndpoint(v){try{if(typeof v!=="string"||v.length>2048)return false;const u=new URL(v);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&!u.hash&&(u.hostname==="fcm.googleapis.com"||u.hostname==="updates.push.services.mozilla.com"||u.hostname==="web.push.apple.com"||u.hostname.endsWith(".push.apple.com"));}catch{return false;}}
const b64=(v,n)=>{try{return typeof v==="string"&&/^[A-Za-z0-9_-]+$/.test(v)&&atob(v.replace(/-/g,"+").replace(/_/g,"/")).length===n}catch{return false}};
export const validPushKey=v=>b64(v,65)&&atob(v.replace(/-/g,"+").replace(/_/g,"/")).charCodeAt(0)===4;
export function validateReminderCommand(c){
 if(c?.action==="subscribe"){if(!keys(c,"action,auth,endpoint,p256dh")||!pushEndpoint(c.endpoint)||!validPushKey(c.p256dh)||!b64(c.auth,16))throw Error("PUSH_INVALID");return c;}
 if(c?.action==="unsubscribe"){if(!keys(c,"action,endpoint")||!pushEndpoint(c.endpoint))throw Error("PUSH_INVALID");return c;}
 if(!id(c?.id))throw Error("REMINDER_INVALID");
 if(c.action==="configure"&&keys(c,"action,enabled,id,interval,reserve")&&typeof c.enabled==="boolean"&&int(c.interval,15,10080)&&int(c.reserve,0,60))return c;
 if(c.action==="clear_history"&&keys(c,"action,confirmed,id")&&c.confirmed===true)return c;
 if(c.action==="confirmed"&&keys(c,"action,id"))return c;
 if(c.action==="snooze"&&keys(c,"action,id,minutes")&&int(c.minutes,1,10080))return c;
 if(c.action==="schedule"&&keys(c,"action,at,id")&&typeof c.at==="string"&&Number.isFinite(Date.parse(c.at))&&new Date(c.at).toISOString()===c.at)return c;
 throw Error("REMINDER_INVALID");
}
export function reminderTransition(old,c,now){const stamp=new Date(now).toISOString();const state=old??{interval_minutes:1440,reserve_minutes:5,enabled:1,last_updated_at:null,next_due_at:null,revision:0};let next={...state,revision:state.revision+1,notified_at:null,updated_at:stamp};
 if(c.action==="configure"){next={...next,interval_minutes:c.interval,reserve_minutes:c.reserve,enabled:c.enabled?1:0,next_due_at:c.enabled?(state.last_updated_at?nextReminder(Date.parse(state.last_updated_at),c.interval,c.reserve):null):null};}
 else if(c.action==="confirmed"){next.last_updated_at=stamp;next.next_due_at=state.enabled?nextReminder(now,state.interval_minutes,state.reserve_minutes):null;}
 else if(c.action==="snooze"){if(!state.enabled)throw Error("REMINDER_DISABLED");next.next_due_at=new Date(now+c.minutes*60000).toISOString();}
 else if(c.action==="schedule"){if(!state.enabled)throw Error("REMINDER_DISABLED");const at=Date.parse(c.at);if(!Number.isFinite(at)||at<=now||at>now+10080*60000)throw Error("REMINDER_TIME_INVALID");next.next_due_at=c.at;}
 else throw Error("REMINDER_INVALID");return next;
}
