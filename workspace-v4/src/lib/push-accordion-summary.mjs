// Display only; a registered subscription is not proof of notification delivery.
export function pushAccordionSummary({data,active,match,hasLocal,needsRepair,busy}){
 if(busy)return {label:"Vykdomas veiksmas…",tone:"neutral"};
 if(!data)return {label:"Prenumeratos būsena nepatvirtinta",tone:"neutral"};
 if(!data.enabled)return {label:"Push siuntimas neaktyvuotas",tone:"neutral"};
 if(needsRepair||match===false||!active&&(hasLocal||data.registered))return {label:"Reikia atkurti pranešimus",tone:"warning"};
 if(active)return {label:"Prenumerata aktyvi",tone:"active"};
 return {label:"Pranešimai neįjungti",tone:"neutral"};
}
