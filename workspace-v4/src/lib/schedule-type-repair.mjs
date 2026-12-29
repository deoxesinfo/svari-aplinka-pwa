// Adapt only a single active rule; the existing schedule change API owns validation,
// conflict detection, future replacement and historical evidence protection.
export function scheduleTypeRepairDraft(rule,address,target=address?.type){
 if(rule?.service_types?.includes("kita"))return null;
 if(!rule?.active||rule.address_id!==address?.id||!["laiptine","teritorija"].includes(target)||!(address.type==="abu"||address.type===target))return null;
 if(rule.service_types.length===1&&rule.service_types[0]===target)return null;
 if(address.type==="abu"&&rule.service_types.length!==1)return null;
 // Do not collapse two genuinely different service schedules into one silently.
 if(rule.service_types.length!==1)return null;
 const {id,active,created_at,updated_at,...base}=rule;
 const days=[...(rule.service_types[0]==="laiptine"?rule.stair_days:rule.yard_days)];
 return {...base,service_types:[target],stair_days:target==="laiptine"?days:[],yard_days:target==="teritorija"?days:[],stair_entrance_numbers:undefined};
}
