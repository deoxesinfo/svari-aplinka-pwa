// V2 candidate: pure scope policy, not an execution adapter.
const groups=[
["personnel","people",["list","detail"],["create","edit","archive"],[]],
["objects","addresses",["list","detail"],["create","update","archive","restore"],["delete"]],
["entrances_territory","addresses",["list","detail"],["update"],[]],
["jobs","jobs",["list","detail"],["create","update","archive","restore","status","comment"],["delete","restoreDeleted"]],
["assignments","jobs",["list","detail"],["assign"],[]],
["schedules","schedules",["list","detail","preview"],["create","update","disable"],["generate"]],
["calendar","schedules",["list","preview"],["reschedule"],[]],
["inspections","jobs",["list","detail"],["inspection"],["complete"]],
["vehicles","inventory",["list","detail"],["item_save","item_archive","item_restore"],["item_delete"]],
["fuel","inventory",["list","detail"],["fuel_create"],[]],
["vehicle_maintenance","inventory",["list","detail"],["item_save","reminder_create","reminder_update","reminder_disable"],[]],
["inventory","inventory",["list","detail"],["category_create","item_save","movement","assignment_create","assignment_return","item_archive","item_restore"],["item_trash","item_delete"]],
["supplies","inventory",["list","detail"],["category_create","item_save","movement"],[]],
["tools","inventory",["list","detail"],["category_create","item_save","assignment_create","assignment_return"],[]],
["photos","photos",["list","detail","counts"],["upload","archive","restore"],["purge"]],
["object_plans","object-plans",["list","detail"],["upload","update"],["delete"]],
["files","media",["list","detail"],["upload","update"],["delete"]],
["messages","messages",["list","detail"],["thread_read","hide_sent","restore_sent"],["send","thread_reply","purge_sent","purge_received"]],
["announcements","messages",["list","detail"],["prepare"],["send","schedule"]],
["push","push-devices",["status"],[],["send"]],
["reminders","ad-reminders",["status","list"],["configure","snooze","schedule","confirmed"],["run_now"]],
["accounts","accounts",["list","detail"],[],["prepare","invite","permissions","suspend","restore","delete","reset_password","save_template"]],
["archive_trash","history",["list","detail"],["restore"],["purge"]],
["reports","overview",["list","summary","export"],[],[]],
["storage","photos/storage",["usage","backup_status"],[],["backup","cleanup","restore"]],
["diagnostics","health",["status","logs"],[],["repair"]],
["settings","settings",["list","detail"],[],["update"]],
["audit","history",["list","detail","release_notes"],[],[]]
];
export const CONTROL_GROUPS=Object.freeze(Object.fromEntries(groups.map(([key,adapter,reads,writes,critical])=>[key,Object.freeze({adapter,read:Object.freeze(reads),write:Object.freeze(writes),critical:Object.freeze(critical)})])));
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
export function operationClass(module,action){
 if(typeof module!=="string"||typeof action!=="string"||!own(CONTROL_GROUPS,module))return null;
 const x=CONTROL_GROUPS[module];
 for(const kind of ["read","write","critical"])if(x[kind].includes(action))return kind;
 return null;
}
// Inputs must come from authenticated server identity and fresh D1 readback,
// never from a model-supplied principal. Legacy grant confers personnel ONLY.
// A supported policy action is not evidence that an adapter exists.
export function authorizeControl({principal,grant,scope,request}={}){
 const deny=code=>({ok:false,code});
 if(!principal||!grant||!request||principal.client!=="svari-aplinka"||request.client!=="svari-aplinka"||
 !["preview","production"].includes(principal.environment)||principal.environment!==request.environment||
 grant.environment!==principal.environment||principal.verified!==true||grant.issuerActiveAdmin!==true||
 grant.revokedAt!==null||!principal.organizationId||principal.organizationId!==grant.organizationId||
 principal.actorId!==grant.actorId||principal.actorEmail!==grant.actorEmail||!grant.id)return deny("CONTROL_IDENTITY_DENIED");
 const kind=operationClass(request.module,request.action);
 if(!kind)return deny("CONTROL_OPERATION_UNKNOWN");
 if(request.module!=="personnel"){
  if(!scope||scope.grantId!==grant.id||scope.organizationId!==grant.organizationId||
 scope.module!==request.module||scope.revokedAt!==null||!["read","write","critical"].includes(scope.level))return deny("CONTROL_SCOPE_REQUIRED");
  const levels={read:1,write:2,critical:3};
  if(levels[scope.level]<levels[kind])return deny("CONTROL_SCOPE_REQUIRED");
 }
 return {ok:true,kind,approval:kind==="read"?"none":kind==="critical"?"separate_exact":"exact_plan",adapter:CONTROL_GROUPS[request.module].adapter};
}
