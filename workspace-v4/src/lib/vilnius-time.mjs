// All manually selected business times are Europe/Vilnius, independent of device zone.
const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Vilnius",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
export function vilniusLocal(value){const p=Object.fromEntries(parts.formatToParts(new Date(value)).map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day+"T"+p.hour+":"+p.minute;}
export function vilniusInstant(value){
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))throw Error("Pasirinkite datą ir laiką.");
 const target=Date.parse(value+"Z");if(!Number.isFinite(target)||new Date(target).toISOString().slice(0,16)!==value)throw Error("Netinkama data arba laikas.");
 // Discover offsets on both sides of any DST transition, then roundtrip exactly.
 const offsets=new Set([-36,-12,0,12,36].map(h=>{const t=target+h*3600000;return Date.parse(vilniusLocal(t)+"Z")-t;}));
 const matches=[...offsets].map(o=>target-o).filter(t=>vilniusLocal(t)===value);
 if(matches.length!==1)throw Error("Šis Lietuvos laikas neegzistuoja arba kartojasi dėl laiko keitimo. Pasirinkite kitą laiką.");
 return new Date(matches[0]).toISOString();
}
