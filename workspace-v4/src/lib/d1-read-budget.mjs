// Session-local timing only. Never cache or trust authorization decisions.
export const UNREAD_POLL_MS=15000;
export const ACCESS_POLL_MS=30000;
// Short wake coalescing, separate from fixed poll frequency. Do not shift the polling deadline.
export const READ_TRIGGER_DEDUP_MS=1000;
export function createReadCadence(interval){
 if(!Number.isFinite(interval)||interval<=0)throw Error("READ_CADENCE_INVALID");
 let last=null;
 return {start(now,force=false){if(!Number.isFinite(now))return false;if(!force&&last!==null&&now>=last&&now-last<interval)return false;last=now;return true;}};
}
// Recruitment links are independent of operational collections/overview/analytics.
// For every other write retain complete verified readback until dependency parity is proven.
export function mutationReadScope(kind,action){
 return kind==="recruitmentLinks"&&["create","activate","deactivate","delete","restore","purge","deletePermanent"].includes(action)?["recruitmentLinks"]:null;
}
