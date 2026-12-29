import {JobNameTags} from "./SmartJobOptions";
import {customScheduleNotes,parseCustomScheduleNotes} from "@/lib/smart-job-options.mjs";
import {SmartSelect} from "@/components/ui/smart-select";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {useRouteToast} from "@/lib/route-toast";
import { BusFront, Save, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, inputCls,textareaCls } from "./ui-bits";
import {useCoreData,type CoreSchedule} from "@/lib/core-data";
import {DAYS} from "@/lib/assignment-labels";
import {entranceNumbersFor} from "@/lib/job-entrances.mjs";
import {assignmentRefs,assignmentError,serviceDrafts,serviceScheduleLabels} from "@/lib/service-assignment.mjs";
import {sameVisitOverlap,classifyScheduleConversion,conversionRefs,scheduleConversionToday} from "@/lib/schedule-conversion.mjs";
import {weekDate} from "@/lib/employee-schedule-view.mjs";
import {defaultCleaningServices} from "@/lib/cleaning-defaults.mjs";
type CleaningService="laiptine"|"teritorija"|"kita";type TransportMode="self"|"public"|"company";type AssignmentDraft=Omit<CoreSchedule,"id"|"active"|"created_at"|"updated_at">;
import { todayISO } from "@/lib/dates";
import type { Address } from "@/lib/types";

export function WorkAssignmentDialog({address,open,onOpenChange,onSaved,initialPersonId,initialDay,initialDate,editRule,service,repairDraft,groupRules,embedded=false,initialRecurrence="weekly"}:{
 address:Address|null;open:boolean;onOpenChange:(open:boolean)=>void;onSaved?:()=>void;initialPersonId?:string;initialDay?:number;initialDate?:string;editRule?:CoreSchedule|null;service?:CleaningService;repairDraft?:AssignmentDraft|null;groupRules?:CoreSchedule[]|null;embedded?:boolean;initialRecurrence?:CoreSchedule["recurrence"]
}){
 const toast=useRouteToast();
 const {data:{people,schedules},busy,mutate}=useCoreData();
 const savingLock=useRef(false),[saving,setSaving]=useState(false);
 const workers=people.filter(p=>p.role==="darbuotojas"&&p.status==="aktyvus");
 const [draft,setDraft]=useState<AssignmentDraft|null>(null),[approvedMerge,setApprovedMerge]=useState("");
 const cutoff=weekDate(scheduleConversionToday(),1);
 const group=!!groupRules?.length&&!!service,groupDrafts=group?serviceDrafts(groupRules,service,cutoff):[],[replaceConfirmed,setReplaceConfirmed]=useState(false);
 const normalizedDraft=draft?{...draft,company_pass:draft.travel_mode==="public"&&draft.company_pass,pass_valid_until:draft.travel_mode==="public"&&draft.company_pass?draft.pass_valid_until:null,notes:draft.notes.trim().slice(0,2000),start_time:draft.start_time||null}:null;
 // Incomplete form fields may not describe a valid cadence yet; the server always rechecks.
 const conversion=(()=>{try{return !group&&editRule&&normalizedDraft?classifyScheduleConversion(editRule,{...normalizedDraft,active:true},schedules,cutoff,address):{merge:[],blocked:[]};}catch{return {merge:[],blocked:[]};}})();
 const selectedWorker=people.find(p=>p.id===normalizedDraft?.person_id);
 const incompatibleRole=!!normalizedDraft&&!selectedWorker?.temporaryWorker&&(selectedWorker?.position==="valytojas"&&normalizedDraft.service_types.includes("teritorija")||selectedWorker?.position==="kiemsargis"&&normalizedDraft.service_types.includes("laiptine"));
 const conflictingVisits=normalizedDraft&&!editRule&&!group?schedules.filter(r=>sameVisitOverlap({...normalizedDraft,active:true},r,scheduleConversionToday())):[];
 const otherWorkerVisits=normalizedDraft&&!editRule&&!group?schedules.filter(r=>r.person_id!==normalizedDraft.person_id&&sameVisitOverlap({...normalizedDraft,person_id:r.person_id,active:true},r,scheduleConversionToday())):[];
 const mergeRefs=conversionRefs(conversion.merge),mergeSignature=JSON.stringify([editRule?.id,editRule?.updated_at,normalizedDraft,cutoff,mergeRefs]);
 const mergeApproved=mergeRefs.length>0&&approvedMerge===mergeSignature;
 useEffect(()=>{
   if(!open||!address)return;setApprovedMerge("");setReplaceConfirmed(false);
   if(group&&groupDrafts.length){const d=groupDrafts[0].draft;setDraft({...d,...(d.recurrence==="once"&&d.single_date<cutoff?{single_date:cutoff,start_date:cutoff}:{})});return;}
   if(editRule){if(repairDraft){setDraft({...repairDraft});return;}const {id,active,created_at,updated_at,...data}=editRule;setDraft(service?{...data,service_types:[service],stair_days:service==="laiptine"?data.stair_days:[],yard_days:service==="teritorija"?data.yard_days:[],stair_entrance_numbers:service==="laiptine"?data.stair_entrance_numbers:undefined}:{...data});return;}
   const available:CleaningService[]=address.type==="abu"?["laiptine","teritorija"]:[address.type];
   const types=service&&available.includes(service)?[service]:defaultCleaningServices(available,people.find(p=>p.id===initialPersonId)?.position) as CleaningService[];
   setDraft({
    address_id:address.id,person_id:initialPersonId||"",
    service_types:types,recurrence:initialRecurrence,
    stair_days:initialDay&&types.includes("laiptine")?[initialDay]:[],yard_days:initialDay&&types.includes("teritorija")?[initialDay]:[],single_date:initialRecurrence==="once"?(initialDate&&initialDate>=todayISO()?initialDate:todayISO()):null,
    start_date:initialDate&&initialDate>=todayISO()?initialDate:todayISO(),start_time:null,
    travel_mode:"self",company_pass:false,pass_valid_until:null,notes:""
   });
 },[open,address?.id,initialPersonId,initialDay,initialDate,editRule?.id,service,repairDraft,groupRules,initialRecurrence]);
 const update=(patch:Partial<AssignmentDraft>)=>{setApprovedMerge("");setDraft(d=>d?{...d,...patch}:d);};
 const setRecurrence=(recurrence:AssignmentDraft["recurrence"])=>{
  if(!draft)return;
  const patch:Partial<AssignmentDraft>={recurrence,single_date:recurrence==="once"?(editRule?cutoff:initialDate&&initialDate>=todayISO()?initialDate:todayISO()):null};
  if(draft.recurrence==="once"&&(recurrence==="weekly"||recurrence==="biweekly")&&draft.single_date){
   const day=(new Date(draft.single_date+"T00:00:00Z").getUTCDay()+6)%7+1;
   if(draft.service_types.includes("laiptine")&&!draft.stair_days.length)patch.stair_days=[day];
   if((draft.service_types.includes("teritorija")||draft.service_types.includes("kita"))&&!draft.yard_days.length)patch.yard_days=[day];
  }
  update(patch);
 };
 const toggleService=(type:CleaningService)=>update({service_types:
   draft?.service_types.includes(type)?draft.service_types.filter(t=>t!==type):[...(draft?.service_types||[]),type],...(type==="laiptine"&&draft?.service_types.includes(type)?{stair_entrance_numbers:undefined}:{})});
 const custom=draft?.service_types.includes("kita")??false;
 const customInfo=parseCustomScheduleNotes(draft?.notes);
 const availableNumbers=entranceNumbersFor(address) as number[],scheduleNumbers=draft?.stair_entrance_numbers??availableNumbers;
 const toggleDay=(kind:"stair_days"|"yard_days",day:number)=>{
   const old=draft?.[kind]||[];
   update({[kind]:old.includes(day)?old.filter(d=>d!==day):[...old,day].sort()} as Partial<AssignmentDraft>);
 };
 const save=async(event:FormEvent)=>{
   event.preventDefault();
   if(!draft||!address)return;
   if(draft.service_types.includes("laiptine")&&draft.stair_entrance_numbers!==undefined&&(!scheduleNumbers.length||scheduleNumbers.some(n=>!availableNumbers.includes(n)))){toast.error("Pasirinkite galiojančias laiptines.");return;}
   if(group&&groupDrafts.length>1&&!replaceConfirmed){toast.error("Patvirtinkite, kad norite pakeisti visą būsimą priskyrimą.");return;}
   if(incompatibleRole){toast.error("Darbuotojo pareigos neatitinka pasirinktos valymo rūšies.");return;}
   if(conversion.blocked.length){toast.error("Yra nesuderinamų grafikų. Patikrinkite žemiau nurodytus konfliktus.");return;}
   if(mergeRefs.length&&!mergeApproved){toast.error("Patvirtinkite žemiau nurodytų suderinamų grafikų sujungimą.");return;}
   if(busy||savingLock.current)return;savingLock.current=true;setSaving(true);
   try{
     const data={...draft,company_pass:draft.travel_mode==="public"&&draft.company_pass,pass_valid_until:draft.travel_mode==="public"&&draft.company_pass?draft.pass_valid_until:null,notes:draft.notes.trim().slice(0,2000)};
     const result=await mutate("schedules",editRule?{action:"change",operation:"edit",scope:group?"assignment":"rule",id:editRule.id,expectedUpdatedAt:editRule.updated_at,confirmed:true,data,...(service?{service}:{}),...(group?{groupRules:assignmentRefs(groupRules)}:mergeApproved?{mergeRules:mergeRefs}:{})}:{action:"create",data},()=>onOpenChange(false));
     const count=result.generated;
     toast.success((editRule?"Grafikas atnaujintas.":"Priskyrimas sukurtas.")+" Nauji darbai: "+count+"."+(result.preserved?" Išsaugoti ankstesni pakeisti darbai: "+result.preserved+".":"")+(result.merged?" Sujungta grafikų: "+result.merged+".":""));
     onSaved?.();
   }catch(error){toast.error(group?assignmentError(error):error instanceof Error&&["SCHEDULE_MERGE_CHANGED","SCHEDULE_MERGE_CONFIRM_REQUIRED"].includes(error.message)?"Grafikų sąrašas pasikeitė arba nepatvirtintas. Atšaukite langą, atnaujinkite duomenis ir peržiūrėkite sujungimą iš naujo.":error instanceof Error&&error.message==="SCHEDULE_OVERLAP_INCOMPATIBLE"?"Kitas grafikas nesuderinamas: kitas darbuotojas, pasikartojantis grafikas arba skirtingi nustatymai. Nieko nepakeista.":error instanceof Error&&error.message==="SCHEDULE_WORKER_SERVICE_CONFLICT"?"Darbuotojo pareigos neatitinka pasirinkto valymo tipo.":error instanceof Error&&error.message==="SCHEDULE_DUPLICATE_VISIT"?"Šiam darbuotojui jau priskirtas sutampantis vizitas. Redaguokite arba sujunkite esamą grafiką.":error.message==="SCHEDULE_OVERLAP"?"Pasirinktas objektas jau turi persidengiantį tos rūšies grafiką.":error instanceof Error&&error.message==="SCHEDULE_HISTORY_PROTECTED"?"Būsimi darbai turi istoriją, nuotraukų arba pavadavimų. Grafikas nepakeistas.":error instanceof Error&&error.message==="SCHEDULE_MONTHLY_ANCHOR_REVIEW"?"Pasirinkite naują mėnesinio grafiko pradžios datą.":error instanceof Error&&error.message==="SCHEDULE_ENTRANCES_SCHEMA_REQUIRED"?"Individualios grafiko laiptinės dar neaktyvuotos duomenų bazėje.":error instanceof Error&&error.message==="SCHEDULE_CADENCE_SCHEMA_REQUIRED"?"Nauji periodai dar neaktyvuoti duomenų bazėje.":error instanceof Error&&error.message==="SCHEDULE_CONFLICT"?"Grafikas pasikeitė. Atnaujinkite duomenis ir bandykite dar kartą.":error instanceof Error&&error.message==="SCHEDULE_GPS_PIN_REQUIRED"?"Adrese nenurodyta GPS vieta. Patikrinkite objekto nustatymus.":error instanceof Error?error.message:"Nepavyko išsaugoti priskyrimo");}finally{savingLock.current=false;setSaving(false);}

 };
 const formContent=<>      {draft&&<form onSubmit={e=>void save(e)} className="sa-assignment-form min-w-0 w-full max-w-full space-y-4">
       <div className="space-y-2">
         <p className="text-sm font-semibold">Darbo tipai</p>{repairDraft&&<p className="text-xs text-muted-foreground">Pirminės dienos, darbuotojas ir nustatymai perkelti. Pakeitimas taikomas nuo rytojaus, istorija lieka; nesaugūs konfliktai neleidžia išsaugoti.</p>}
         {(["laiptine","teritorija"] as const).filter(type=>(!service||type===service)&&(address?.type==="abu"||address?.type===type))
           .map(type=><label key={type} className="flex items-center gap-2 rounded-lg border p-3 text-sm">
           <input type="checkbox" className="size-4 accent-primary" checked={draft.service_types.includes(type)} disabled={!!service||custom}
             onChange={()=>toggleService(type)}/>{type==="laiptine"?"Laiptinių valymas":"Teritorijos valymas"}
           </label>)}
         {!service&&<label className="flex items-center gap-2 rounded-lg border p-3 text-sm"><input type="checkbox" className="size-4 accent-primary" checked={custom} disabled={!!editRule} onChange={()=>update(custom?{service_types:address.type==="abu"?["laiptine","teritorija"]:[address.type],notes:customInfo.notes,yard_days:[],stair_days:[]}:{service_types:["kita"],stair_entrance_numbers:undefined,stair_days:[],yard_days:initialDay?[initialDay]:[],notes:"Darbo pavadinimas: \n"+draft.notes})}/>Kitas darbas</label>}
         {custom&&<JobNameTags value={customInfo.name} onChange={name=>update({notes:"Darbo pavadinimas: "+name+"\n"+customInfo.notes})}/>}
       </div>
       {draft.service_types.includes("laiptine")&&availableNumbers.length>0&&<section className="space-y-2 rounded-lg border p-3 text-sm"><div className="flex items-center justify-between"><strong>Kurias laiptines valyti?</strong><span>{scheduleNumbers.length} iš {availableNumbers.length}</span></div><div className="grid max-h-60 grid-cols-5 gap-2 overflow-auto sm:grid-cols-8">{availableNumbers.map(n=><button type="button" key={n} aria-pressed={scheduleNumbers.includes(n)} aria-label={n+" laiptinė"} onClick={()=>update({stair_entrance_numbers:scheduleNumbers.includes(n)?scheduleNumbers.filter(x=>x!==n):[...scheduleNumbers,n].sort((a,b)=>a-b)})} className={"min-h-11 rounded-lg border font-semibold "+(scheduleNumbers.includes(n)?"bg-green-700 border-green-700 text-white":"bg-card")}>{n}</button>)}</div><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" size="sm" onClick={()=>update({stair_entrance_numbers:undefined})}>Visos pagal adresą</Button><Button type="button" variant="ghost" size="sm" onClick={()=>update({stair_entrance_numbers:[]})}>Atžymėti visas</Button></div><p className="text-xs text-muted-foreground">{draft.stair_entrance_numbers===undefined?"Visos laiptinės pagal aktualų adresą.":"Pasirinkti konkretūs numeriai bus naudojami kiekvienam naujam grafiko darbui."}</p></section>}
       <Field label="Darbuotojas">
         <SmartSelect className={inputCls} required disabled={Boolean(initialPersonId||editRule)} value={draft.person_id} onChange={e=>update({person_id:e.target.value})}>
           <option value="">Pasirinkti darbuotoją</option>
           {workers.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
         </SmartSelect>
         {!workers.length&&<p className="mt-1 text-xs text-amber-700">Pirma sukurkite aktyvų darbuotoją skiltyje „Darbuotojai“.</p>}
       </Field>
       {!embedded&&<div className="space-y-2">
         <p className="text-sm font-semibold">Darbo periodiškumas</p>
         <label className="flex items-center gap-2 text-sm">
           <input type="radio" checked={draft.recurrence==="once"} onChange={()=>setRecurrence("once")}/>
           Vienkartinis darbas
         </label>
         <label className="flex items-center gap-2 text-sm">
           <input type="radio" checked={draft.recurrence==="weekly"} onChange={()=>setRecurrence("weekly")}/>
           Kiekvieną savaitę
         </label>
         <label className="flex items-center gap-2 text-sm"><input type="radio" checked={draft.recurrence==="biweekly"} onChange={()=>setRecurrence("biweekly")}/>Kas dvi savaites</label>
         <label className="flex items-center gap-2 text-sm"><input type="radio" checked={draft.recurrence==="monthly"} onChange={()=>setRecurrence("monthly")}/>Kartą per mėnesį</label>
       </div>}
       {draft.recurrence==="once"?
         <Field label="Darbo data">
           <input type="date" className={inputCls+" block min-w-0 max-w-full"} min={editRule?cutoff:todayISO()} value={draft.single_date||todayISO()}
             onChange={e=>update({single_date:e.target.value})}/>
         </Field>:
         <div className="space-y-3">
           {draft.recurrence!=="monthly"&&draft.service_types.map(type=>{
             const key=type==="laiptine"?"stair_days":"yard_days";
             return <div key={type} className="space-y-2">
               <p className="text-sm font-medium">{type==="laiptine"?"Laiptinių valymo dienos":type==="kita"?"Darbo dienos":"Teritorijos valymo dienos"}</p>
               <div className="flex flex-wrap gap-1.5">
                 {DAYS.map((day,i)=><button key={day} type="button"
                   aria-pressed={draft[key].includes(i+1)}
                   className={"min-h-10 min-w-10 rounded-lg border px-2 text-sm "+(draft[key].includes(i+1)?"border-primary bg-primary/10 font-semibold text-primary":"bg-background")}
                   onClick={()=>toggleDay(key,i+1)}>{day}</button>)}
               </div>
             </div>
           })}
           <Field label={draft.recurrence==="monthly"?"Pirmojo mėnesinio darbo data":"Grafiko pradžia"}>
             <input type="date" min={editRule?undefined:todayISO()} className={inputCls+" block min-w-0 max-w-full"} value={draft.start_date}
               onChange={e=>update({start_date:e.target.value})}/>
           </Field>
           {draft.recurrence==="monthly"&&<p className="text-xs text-muted-foreground">Kartojama tą pačią mėnesio dieną. Trumpesnį mėnesį – paskutinę jo dieną.</p>}
           {draft.recurrence==="biweekly"&&<p className="text-xs text-muted-foreground">Pasirinktos savaitės dienos kartojamos kas antrą kalendorinę savaitę nuo grafiko pradžios.</p>}
         </div>}
       <Field label="Darbo pradžios laikas (neprivalomas)">
         <div className="flex items-center gap-2">
           <input key={draft.start_time===null?"time-empty":"time-filled"} type="time" className={inputCls+" min-w-0 flex-1"}
             value={draft.start_time||""} onChange={e=>update({start_time:e.target.value||null})}/>
           <Button type="button" variant="outline" size="icon" className="min-h-11 min-w-11 shrink-0"
             aria-label="Išvalyti darbo pradžios laiką" title="Išvalyti laiką"
             onClick={()=>update({start_time:null})} disabled={!draft.start_time}><X className="size-5"/></Button>
         </div>
         <p className="mt-1 text-xs text-muted-foreground">
           {draft.start_time?"Pasirinktas laikas: "+draft.start_time:"Laikas nenurodytas – darbas planuojamas be valandos."}
         </p>
       </Field>
       <div className="space-y-2 rounded-xl border p-3">
         <p className="flex items-center gap-2 text-sm font-semibold"><BusFront className="size-4"/> Darbuotojo transportas</p>
         <SmartSelect className={inputCls} value={draft.travel_mode}
           onChange={e=>update({travel_mode:e.target.value as TransportMode,company_pass:false,pass_valid_until:null})}>
           <option value="self">Vyksta savarankiškai (savo transportu)</option>
           <option value="public">Viešasis transportas</option>
           <option value="company">Įmonės automobilis</option>
         </SmartSelect>
         {draft.travel_mode==="public"&&<>
           <label className="flex items-center gap-2 text-sm">
             <input type="checkbox" checked={draft.company_pass}
               onChange={e=>update({company_pass:e.target.checked,pass_valid_until:null})} className="size-4 accent-primary"/>
             Įmonė suteikia nuolatinį bilietą
           </label>
           {draft.company_pass&&<Field label="Bilieto galiojimas iki (neprivaloma)">
             <input type="date" className={inputCls+" block min-w-0 max-w-full"} value={draft.pass_valid_until||""}
               onChange={e=>update({pass_valid_until:e.target.value||null})}/>
           </Field>}
         </>}
         {draft.travel_mode==="company"&&<p className="text-xs text-muted-foreground">
           Automobilių sąrašą ir konkretų automobilio priskyrimą pridėsime vėliau.
         </p>}
       </div>
       <Field label="Papildoma informacija (neprivaloma)">
         <textarea rows={3} maxLength={2000} className={textareaCls} value={custom?customInfo.notes:draft.notes}
           onChange={e=>update({notes:custom?"Darbo pavadinimas: "+customInfo.name+"\n"+e.target.value:e.target.value})} placeholder="Pvz., susitikti su vairuotoju, paimti raktus…"/>
       </Field>
       {draft.recurrence!=="once"&&<p className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
         Darbai sugeneruojami artimiausioms 4 savaitėms. Atidarant programėlę grafikas bus papildomas.
         Atliekami darbai išsaugomi atskirai, jų istorija lieka.
       </p>}
       {editRule&&service&&editRule.service_types.length===2&&<p className="text-xs text-muted-foreground">Keičiamas tik pasirinktas valymo tipas; kitas lieka ankstesniam darbuotojui.</p>}
       {group&&groupDrafts.length>1&&<section className="space-y-2 rounded-lg border p-3 text-sm"><strong>Dabartinės darbo dienos</strong>{serviceScheduleLabels(groupRules,service).map(label=><p key={label}>{label}</p>)}<label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={replaceConfirmed} onChange={e=>setReplaceConfirmed(e.target.checked)}/>Patvirtinu, kad visos būsimos šio darbuotojo valymo dienos ir skirtingi periodai bus pakeisti pasirinktu grafiku. Apsaugoti darbai išliks.</label></section>}
       {group&&<p className="rounded-lg bg-muted/50 p-3 text-xs">Pakeitimas nuo rytojaus. Ankstesni ir šiandienos darbai bei darbai su nuotraukomis, istorija ar pavadavimais išsaugomi. Kitas valymo tipas nekeičiamas.</p>}
       {editRule&&!group&&<p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">Visas grafikas keičiamas nuo rytojaus. Ankstesni ir šiandienos darbai išsaugomi; būsimi nepakeisti darbai archyvuojami ir generuojami iš naujo. Darbai su nuotraukomis, pakeitimais ar pavadavimais blokuos pakeitimą. Paspaudę „Išsaugoti grafiką“ patvirtinsite pakeitimą.</p>}
       {incompatibleRole&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-900">{selectedWorker?.name}: pareigos neatitinka pasirinktos valymo rūšies. Pasirinkite tinkamą darbuotoją arba patikrinkite jo kortelę.</p>}
       {otherWorkerVisits.length>0&&<section className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"><strong>Šį objektą tuo pačiu metu jau valo kitas darbuotojas</strong>{otherWorkerVisits.map(r=><p key={r.id}>{people.find(p=>p.id===r.person_id)?.name||"Darbuotojas"} · {r.service_types.map(s=>s==="laiptine"?"Laiptinės":"Teritorija").join(", ")} · {r.single_date||r.start_date} · {r.start_time||"Be laiko"}</p>)}<p>Patikrinkite, ar tai atskiras teisėtas vizitas.</p></section>}
       {conflictingVisits.length>0&&<section className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900"><strong>Šiam adresui jau priskirtas sutampantis vizitas</strong>{conflictingVisits.map(r=><p key={r.id}>{people.find(p=>p.id===r.person_id)?.name||"Darbuotojas"} · {r.service_types.map(s=>s==="laiptine"?"Laiptinės":"Teritorija").join(", ")} · {r.single_date||r.start_date} · {r.start_time||"Be laiko"}</p>)}</section>}
       {editRule&&conversion.blocked.length>0&&<section className="space-y-2 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900"><strong>Nesuderinami grafikai – automatiškai nekeičiami</strong>{conversion.blocked.map(r=><p key={r.id}>{r.single_date||r.start_date} · {people.find(p=>p.id===r.person_id)?.name||"Kitas priskyrimas"} · {r.service_types.map(s=>s==="laiptine"?"Laiptinės":"Teritorija").join(", ")} · {r.recurrence==="once"?"Skiriasi darbuotojas, valymo apimtis arba grafiko nustatymai":"Jau yra pasikartojantis grafikas"}</p>)}</section>}
       {editRule&&mergeRefs.length>0&&<section className="space-y-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm"><strong>Sujungti suderinamus grafikus ({mergeRefs.length})</strong><p>Šie darbai sutampa su nauju periodiškumu. Ankstesnė istorija išliks; nepakeisti būsimi darbai bus archyvuojami ir sugeneruojami be dublikatų.</p>{conversion.merge.map(r=><p key={r.id}>{r.single_date||r.start_date} · {r.recurrence==="weekly"?"Kiekvieną savaitę · ":"Vienkartinis · "}{r.service_types.map(s=>s==="laiptine"?"Laiptinių valymas: "+r.stair_days.map(d=>DAYS[d-1]).join(", "):"Teritorijos valymas: "+r.yard_days.map(d=>DAYS[d-1]).join(", ")).join(" · ")}</p>)}<label className="flex items-start gap-2"><input type="checkbox" className="mt-1 size-4 accent-primary" checked={mergeApproved} onChange={e=>setApprovedMerge(e.target.checked?mergeSignature:"")}/>Patvirtinu išvardytų grafikų sujungimą.</label></section>}
       <DialogFooter className="mt-3 flex flex-col-reverse gap-4 border-t pt-5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:gap-4 sm:space-x-0 [&>button]:min-h-11">
         <Button type="button" variant="outline" disabled={saving} onClick={()=>{if(!savingLock.current)onOpenChange(false)}}>Atšaukti</Button>
         <Button type="submit" disabled={busy||saving||!workers.length||group&&groupDrafts.length>1&&!replaceConfirmed||conversion.blocked.length>0||incompatibleRole||conflictingVisits.length>0||mergeRefs.length>0&&!mergeApproved}><Save className="size-4"/>
           {saving?"Saugoma…":busy?"Baigiamas duomenų atnaujinimas…":editRule?"Išsaugoti grafiką":"Išsaugoti priskyrimą"}
         </Button>
       </DialogFooter>
     </form>} </>;
 if(embedded)return formContent;
 return <Dialog open={open} onOpenChange={o=>{if(!savingLock.current)onOpenChange(o)}}>
   <DialogContent className="sa-assignment-dialog max-h-[90dvh] w-[calc(100vw-1rem)] max-w-xl min-w-0 overflow-x-hidden overflow-y-auto overscroll-contain px-4 pb-6 pt-6 sm:p-6">
     <DialogHeader>
       <DialogTitle>{repairDraft?"Keisti valymo tipą":editRule?"Redaguoti grafiką":"Priskirti darbą"}</DialogTitle>
       <DialogDescription>{address?.street}, {address?.city} · darbuotojas pasirenkamas iš Personalo sąrašo</DialogDescription>
     </DialogHeader>
     {formContent}
   </DialogContent>
 </Dialog>;
}
