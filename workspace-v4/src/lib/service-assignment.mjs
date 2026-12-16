import {weekStart} from "./employee-schedule-view.mjs";
const DAYS=["Pr","An","Tr","Kt","Pn","Št","Sk"];
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b);
export const serviceRules=(rules,addressId,personId,service,today)=>rules.filter(r=>r.active&&r.address_id===addressId&&r.person_id===personId&&r.service_types.includes(service)&&(r.recurrence!=="once"||r.single_date>=today)).sort((a,b)=>a.id.localeCompare(b.id));
// The displayed occurrence may retain its historical rule ID after a schedule edit.
// Resolve current assignment by employee, address and cleaning service, never by that old ID.
export function employeeRowAssignment(rules,row,personId,today){
 if(!row||!["laiptine","teritorija"].includes(row.service))return [];
 return serviceRules(rules,row.addressId,personId,row.service,today);
}

/** Present the same active assignment that the edit/transfer controls resolve.
 * The occurrence's historical rule is only a fallback; never mutate it or its job.
 */
export function employeeRowPeriod(group,row){
 const active=group.length>0,rules=active?group:row.rule?[row.rule]:[];
 if(!rules.length)return {periodic:"Vienas darbas",days:[row.day]};
 const days=sorted(rules.flatMap(r=>{
  if(r.recurrence==="weekly"||r.recurrence==="biweekly")return row.service==="laiptine"?r.stair_days:r.yard_days;
  if(r.recurrence==="once"&&active&&r.single_date)return [(new Date(r.single_date+"T00:00:00Z").getUTCDay()+6)%7+1];
  return active?[]:[row.day]; // monthly has no fixed weekday
 }));
 const r=rules[0];
 const periodic=rules.length>1?serviceScheduleLabels(rules,row.service).join(" / "):
  r.recurrence==="weekly"?"Kiekvieną savaitę":
  r.recurrence==="biweekly"?"Kas dvi savaites":
  r.recurrence==="monthly"?"Kartą per mėnesį"+(active?" · "+Number(r.start_date.slice(-2))+" d.":""):
  r.recurrence==="once"?"Vienkartinis"+(active&&r.single_date!==row.date?" · "+r.single_date:""):"Vienas darbas";
 return {periodic,days};
}

export const assignmentRefs=rules=>rules.map(r=>({id:r.id,revision:r.updated_at})).sort((a,b)=>a.id.localeCompare(b.id));
export function narrowService(r,service){
 const {id,created_at,updated_at,active,...d}=r;
 return {...d,service_types:[service],stair_days:service==="laiptine"?[...d.stair_days]:[],yard_days:service==="teritorija"?[...d.yard_days]:[],stair_entrance_numbers:service==="laiptine"?d.stair_entrance_numbers:undefined};
}
const key=(r,cutoff)=>JSON.stringify([r.recurrence,r.recurrence==="once"?r.single_date:r.recurrence==="weekly"?[r.start_date,cutoff].sort().at(-1):r.recurrence==="biweekly"?[weekStart(r.start_date),r.start_date]:r.start_date,r.start_time??null,r.travel_mode,r.company_pass,r.pass_valid_until??null,r.notes??"",r.stair_entrance_numbers??null]);
// Consolidate truly identical terms, not distinct times or staircase scopes.
export function serviceDrafts(rules,service,cutoff){
 const grouped=new Map();
 for(const r of rules){const d=narrowService(r,service),k=key(d,cutoff),g=grouped.get(k);
 if(g){g.draft.stair_days=sorted([...g.draft.stair_days,...d.stair_days]);g.draft.yard_days=sorted([...g.draft.yard_days,...d.yard_days]);g.ids.push(r.id);}
 else grouped.set(k,{draft:d,ids:[r.id]});}
 return [...grouped.values()];
}
export function serviceScheduleLabels(rules,service){
 const groups=new Map();
 for(const r of rules){const cadence=r.recurrence,anchor=cadence==="once"?r.single_date:cadence==="monthly"?Number(r.start_date.slice(-2)):cadence==="biweekly"?weekStart(r.start_date):"",k=JSON.stringify([cadence,anchor,r.start_time??null,r.stair_entrance_numbers??null]);let g=groups.get(k);
 if(!g){g={r,days:[]};groups.set(k,g);}
 g.days=sorted([...g.days,...(service==="laiptine"?r.stair_days:r.yard_days)]);}
 return [...new Set([...groups.values()].map(({r,days})=>(r.recurrence==="once"?"Vienkartinis · "+r.single_date:r.recurrence==="monthly"?"Kas mėnesį · "+Number(r.start_date.slice(-2))+" d.":(r.recurrence==="biweekly"?"Kas dvi savaites":"Kiekvieną savaitę")+" · "+days.map(d=>DAYS[d-1]).join(", "))+(r.start_time?" · "+r.start_time:"")+(service==="laiptine"&&r.stair_entrance_numbers?.length?" · Laiptinės "+r.stair_entrance_numbers.join(", "):"")))];
}

/** Display existing schedule fields without merging different employee/service terms or changing data.
 * This helper receives only the rules already admitted by the shared assignment panel. */
export function serviceScheduleDetails(rules,service){
 const groups=new Map(),text=v=>typeof v==="string"?v.trim():"";
 const transport={self:"Savo transportu",public:"Viešasis transportas",company:"Įmonės automobilis"};
 for(const r of rules){
  const startDate=r.recurrence==="once"?"":text(r.start_date);
  const travel=transport[r.travel_mode]??"";
  const companyPass=r.travel_mode==="public"&&r.company_pass===true;
  const passUntil=companyPass?text(r.pass_valid_until):"";
  const notes=text(r.notes);
  if(!startDate&&!travel&&!notes&&!companyPass)continue;
  const key=JSON.stringify([startDate,travel,companyPass,passUntil,notes]);
  let group=groups.get(key);
  if(!group){group={rules:[],startDate,travel,companyPass,passUntil,notes};groups.set(key,group);}
  group.rules.push(r);
 }
 return [...groups.values()].map(({rules,...v})=>({...v,label:serviceScheduleLabels(rules,service).join(" / ")}));
}

export function assignmentError(e){
 const code=e instanceof Error?e.message:String(e);
 return ({SCHEDULE_GROUP_CHANGED:"Priskyrimas pasikeitė. Atnaujinkite adresą ir bandykite dar kartą.",SCHEDULE_GROUP_OVERLAP:"Pasirinktas darbuotojas jau turi sutampantį vizitą. Pasirinkite kitą darbuotoją arba grafiką.",SCHEDULE_GROUP_LIMIT:"Priskyrimo apimtis viršija saugią vieno veiksmo ribą. Duomenys nepakeisti.",SCHEDULE_GROUP_COLLISION:"Tą dieną jau yra kitas priskirtas darbas. Duomenys nepakeisti.",SCHEDULE_CONFLICT:"Duomenys pasikeitė atliekant veiksmą. Atnaujinkite adresą.",SCHEDULE_WORKER_UNAVAILABLE:"Darbuotojas neaktyvus arba nepasiekiamas.",SCHEDULE_DATE_INVALID:"Patikrinkite grafiko pradžios datą.",SCHEDULE_ENTRANCES_SCHEMA_REQUIRED:"Konkrečių laiptinių pasirinkimas šioje aplinkoje dar neįjungtas.",SCHEDULE_CADENCE_SCHEMA_REQUIRED:"Šis periodiškumas šioje aplinkoje dar neįjungtas.",SCHEDULE_ENTRANCES_INVALID:"Patikrinkite pasirinktas laiptines.",CORE_BUSY:"Vykdomas kitas veiksmas. Pabandykite jam pasibaigus.",SCHEDULE_MONTHLY_ANCHOR_REVIEW:"Pasirinkite tinkamą mėnesinio grafiko pradžią.",SCHEDULE_GPS_PIN_REQUIRED:"Pirmiausia patvirtinkite adreso GPS vietą.",SCHEDULE_DAYS_INVALID:"Pasirinkite bent vieną darbo dieną.",SCHEDULE_WRITE_UNCONFIRMED:"Įrašymo rezultatas nepatvirtintas. Atnaujinkite adresą ir patikrinkite, ar veiksmas atliktas; nekartokite automatiškai."})[code]??"Nepavyko patvirtinti priskyrimo. Atnaujinkite adresą prieš kartodami.";
}
