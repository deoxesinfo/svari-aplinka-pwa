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
// Proven dependency groups for known core writes. Unknown and irreversible operations
// retain full verified readback. Read plan still intersects the current account grants.
export function mutationReadScope(kind,action){
 if(kind==="recruitmentLinks"&&["create","rename","activate","deactivate","delete","restore","purge","deletePermanent"].includes(action))return ["recruitmentLinks"];
 if(kind==="jobs"&&["status","missed","undoOutcome","cancelOverdue","archive","restore","restoreDeleted","comment","inspection"].includes(action))return ["jobs","overview"];
 if(kind==="jobs"&&["create","update","transfer"].includes(action))return ["jobs","addresses","people","overview"];
 if(kind==="addresses"&&action==="create")return ["addresses"];
 if(kind==="addresses"&&["update","archive","restore"].includes(action))return ["addresses","jobs","schedules","overview"];
 if(kind==="people"&&["create","createBatch"].includes(action))return ["people"];
 if(kind==="people"&&["update","archive","rehire","trash","restoreTrash"].includes(action))return ["people","jobs","addresses","schedules","overview"];
 if(kind==="schedules"&&["create","change","fill"].includes(action))return ["schedules","jobs","addresses","overview"];
 return null;
}
