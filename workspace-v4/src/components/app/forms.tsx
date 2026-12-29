import {JobNameTags} from "./SmartJobOptions";
import {SmartSelect} from "@/components/ui/smart-select";
import {useAppConfirm} from "./AppConfirmProvider";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import {CalendarDays,Plus,Trash2,LoaderCircle,CheckCircle2,AlertCircle,ChevronDown,ChevronUp} from "lucide-react";
import {initialAddressEntranceRows,entranceDraftForSave,normalizeEntranceDetails,commonBuildingFloors,territoryEntranceOptions,PROPERTY_ADMINISTRATORS} from "@/lib/address-extensions.mjs";
import {useRouteToast} from "@/lib/route-toast";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useCoreData,type CoreAddress,type CoreJob } from "@/lib/core-data";
import { addressPayload,jobPayload,type AddressInput,type JobInput } from "@/lib/core-form-fields";
import { todayISO } from "@/lib/dates";
import { ADDRESS_TYPE_LABEL, JOB_TYPE_LABEL, PRIORITY_LABEL, STATUS_LABEL, OBJECT_STATUS_LABEL, type Address, type Job } from "@/lib/types";
import { Field, inputCls, textareaCls, AccessCode } from "./ui-bits";
import {isStairJob,entranceNumbersFor,selectedEntranceInfo,territoryAccessInfo} from "@/lib/job-entrances.mjs";
import {ADMIN_TASK_ID,TASK_CHECKLIST,taskInstructions,isAdminResponsible,withAdminResponsibility} from "@/lib/task-instructions.mjs";
import {hasWorkEvidence} from "@/lib/tabelis-snapshot.mjs";
import { AddressLocationPicker } from "./AddressLocationPicker";
import {ObjectPlanGallery,PendingObjectPlanPicker,uploadObjectPlanFile} from "./ObjectPlanGallery";
import {useWorkspace} from "@/lib/workspace";
import {holdPhoto} from "@/lib/pwa-update-contract.mjs";
import {floorOptions,stairMultiplierFor} from "@/lib/stair-multiplier.mjs";
import { hasConfirmedPin } from "@/lib/address-gps";
import { isAvailableJobAddress, selectDefaultJobAddressId } from "@/lib/job-address";
import {splitStreet,joinStreet,cityFields,joinCity} from "@/lib/address-fields.mjs";

const emptyAddress: AddressInput = { street: "", city: "Kaunas", gpsProtectionEnabled:false, type: "abu", status: "aktyvus", isPriority: false, entrances: 0, stairwellVisitsPerWeek: 1, territoryVisitsPerWeek: 1, instructions: "", accessCode: "", notes: "" };

// Access codes are not account credentials. Do not expose a password input to
// browser credential managers. Mask the controlled display until explicitly
// revealed or focused, and ignore input events before manual focus.
function AddressManualInput({value,onChange,label,name,placeholder,maxLength,masked=false}:{value:string;onChange:(s:string)=>void;label:string;name:string;placeholder?:string;maxLength?:number;masked?:boolean}){
 const [active,setActive]=useState(false);
 return <input type="text" aria-label={label} name={name} className={inputCls} value={masked&&!active&&value?"••••••":value} placeholder={placeholder} maxLength={maxLength} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} data-lpignore="true" data-1p-ignore="true" data-bwignore="true" readOnly={!active} onFocus={()=>setActive(true)} onBlur={()=>setActive(false)} onChange={e=>{if(active)onChange(e.target.value);}}/>;
}
function StairCountControls({floors,override,onFloors,onOverride}:{floors?:number|null;override?:1|2|3|null;onFloors:(n:number|null)=>void;onOverride:(n:1|2|3|null)=>void}){
 const factor=stairMultiplierFor({buildingFloorCount:floors,stairMultiplier:override});
 return <div className="grid min-w-0 items-start gap-2 sm:grid-cols-2"><Field label="Aukštų skaičius (bendras namo)"><SmartSelect className={inputCls} value={floors??""} onChange={e=>{onFloors(e.target.value?Number(e.target.value):null);onOverride(null);}}><option value="">Nenurodyta</option>{floorOptions(floors).map(n=><option key={n} value={n}>{n}</option>)}</SmartSelect></Field><div className="space-y-1 text-sm"><p className="font-medium">Laiptinių apskaita</p>{([2,3] as const).map(n=><label key={n} className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={factor===n} onChange={e=>onOverride(e.target.checked?n:1)}/>Skaičiuoti kaip {n} laiptines</label>)}<button type="button" className="text-xs text-primary underline" onClick={()=>onOverride(null)}>{override==null?"Automatinis":"Grąžinti automatinį"}</button></div></div>;
}

export function AddressFormDialog({
  open, onOpenChange, address, onSaved,
}: { open: boolean; onOpenChange: (o: boolean) => void; address?: CoreAddress; onSaved?: (a: CoreAddress) => void }) {
 const toast=useRouteToast();
  const {session}=useWorkspace();
  const scope=session.organization.id+":"+session.user.id,scopeRef=useRef(scope),alive=useRef(true);scopeRef.current=scope;
  useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
  const [planFiles,setPlanFiles]=useState<File[]>([]),[planProgress,setPlanProgress]=useState("");
  const {busy,mutate,recordPending}=useCoreData();
  const mediaLock=useRef(false),[mediaBusy,setMediaBusy]=useState(false);const mediaChanged=(b:boolean)=>{mediaLock.current=b;setMediaBusy(b)};
  const savingLock=useRef(false),[saving,setSaving]=useState(false);const original=useRef<CoreAddress|undefined>(address);
  const [v, setV] = useState<AddressInput>(emptyAddress);
  const [rows,setRows]=useState<NonNullable<Address["entranceDetails"]>>([]),[rowsEdited,setRowsEdited]=useState(false),[showCodes,setShowCodes]=useState(false),[selectedEntrance,setSelectedEntrance]=useState<number|null>(null);
  const [parts,setParts]=useState(()=>splitStreet("")),[city,setCity]=useState(()=>cityFields("Kaunas"));
  useEffect(() => {
    if (open){setPlanFiles([]);setPlanProgress("");original.current=address;const initial=address?{...address}:{...emptyAddress};setV(initial);const initialRows=initialAddressEntranceRows(address);setRows(initialRows);setRowsEdited(false);setShowCodes(false);setSelectedEntrance(initialRows[0]?.number??null);setParts(splitStreet(initial.street));setCity(cityFields(initial.city));}
  }, [open, address?.id,scope]);
  const up = <K extends keyof AddressInput>(k: K, val: AddressInput[K]) => setV((s) => ({
    ...s,[k]:val,
    ...((k==="street"||k==="city")&&s[k]!==val?{latitude:undefined,longitude:undefined,gpsLocationConfirmed:false,gpsReference:undefined}:{}),
  }));
  const patchGps=(patch:Partial<AddressInput>)=>setV(s=>({...s,...patch}));
  const activeEntrance=rows.find(r=>r.number===selectedEntrance)??rows[0];

  const submit = async(e: FormEvent) => {
    e.preventDefault();
    if (!parts.street.trim() || !v.street.trim() || !v.city.trim() || (city.choice==="Kauno rajonas"&&!city.custom.trim()&&(!address||address.city!==v.city))) return toast.error("Įveskite gatvę ir miestą");
    if(v.gpsProtectionEnabled&&!hasConfirmedPin(v))return toast.error("GPS apsaugai patvirtinkite tikslią objekto vietą žemėlapyje");
    let entranceDraft:Pick<AddressInput,"entranceDetails"|"entrances">;try{entranceDraft=entranceDraftForSave(v.type,v.type==="teritorija"?rows:normalizeEntranceDetails(rows),original.current,rowsEdited);}catch{return toast.error("Patikrinkite laiptinių numerius ir kodus");}
    const saved: AddressInput = { ...v,...entranceDraft,
      stairwellVisitsPerWeek: v.type === "teritorija" ? undefined : v.stairwellVisitsPerWeek,
      territoryVisitsPerWeek: v.type === "laiptine" ? undefined : v.territoryVisitsPerWeek
    };
    if(saved.propertyAdministrator==="Kita"&&!saved.propertyAdministratorOther?.trim())return toast.error("Įrašykite administratoriaus pavadinimą");
    if (saved.status === "nebeaptarnaujamas" && !saved.serviceEndedAt) return toast.error("Nurodykite aptarnavimo pabaigos datą");
    if(busy||savingLock.current||mediaLock.current||original.current&&recordPending("addresses",original.current.id))return;savingLock.current=true;setSaving(true);
    const files=original.current?[]:[...planFiles],sameSession=()=>alive.current&&scopeRef.current===scope;let created:CoreAddress|undefined;
    try{const data=addressPayload(saved);let notified=false;const confirmed=(result?:{item?:CoreAddress})=>{if(files.length){created=result?.item??created;return;}if(notified||!sameSession())return;notified=true;toast.success(address?"Adresas išsaugotas":"Adresas sukurtas");onOpenChange(false);};const result=await mutate("addresses",original.current?{action:"update",id:original.current.id,expectedUpdatedAt:original.current.updatedAt,data}:{action:"create",data},confirmed);
      if(!sameSession())return;
      if(files.length){
        created=result.item;if(!created?.id)throw Error("ADDRESS_CREATE_UNCONFIRMED");
        const release=holdPhoto();let n=0;try{
          for(const file of files){if(!sameSession())return;setPlanProgress("Įkeliama "+(n+1)+" iš "+files.length+"…");await uploadObjectPlanFile(session.organization.id,created.id,file,sameSession);n++;}
          if(sameSession())toast.success("Adresas sukurtas. Įkelta "+n+" plano nuotraukų.");
        }catch(e){if(sameSession())toast.error("Adresas sukurtas. Patvirtinta "+n+" iš "+files.length+" plano nuotraukų. "+(e instanceof Error?e.message:"Įkėlimas nepatvirtintas.")+" Patikrinkite išsaugoto adreso planus prieš kartodami įkėlimą.");}
        finally{release();if(sameSession())window.dispatchEvent(new Event("sa-plans-changed"));}
        if(!sameSession())return;setPlanFiles([]);setPlanProgress("");onOpenChange(false);
      }else confirmed();onSaved?.(result.item);
    }catch{if(sameSession()){toast.error(created?.id?"Adresas sukurtas, tačiau duomenų patikra nebaigta. Atidarykite esamą adresą ir patikrinkite planus. Nekartokite adreso kūrimo.":"Adreso išsaugojimas nepatvirtintas. Patikrinkite duomenis prieš kartodami veiksmą.");if(created?.id)onOpenChange(false);}}finally{savingLock.current=false;if(sameSession())setSaving(false);}
  };

  return (
    <Dialog open={open} onOpenChange={o=>{if(!savingLock.current&&!mediaLock.current)onOpenChange(o);}}>
      <DialogContent className="sa-address-dialog max-h-[90dvh] w-[calc(100vw-1.25rem)] max-w-5xl min-w-0 overflow-x-hidden overflow-y-auto overscroll-contain px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6 sm:p-6">
        <DialogHeader>
          <DialogTitle>{address ? "Redaguoti adresą" : "Naujas adresas"}</DialogTitle>
          <DialogDescription className="sr-only">Objekto adreso ir aptarnavimo duomenys.</DialogDescription>
        </DialogHeader>
        <form autoComplete="off" onSubmit={submit} className="grid min-w-0 grid-cols-1 gap-3 [&_input]:min-w-0 [&_input]:max-w-full [&_select]:min-w-0">
          <section className="min-w-0 space-y-3 rounded-xl border p-3 sm:p-4" data-testid="address-identity"><h3 className="text-base font-semibold">Adresas</h3><div className="grid min-w-0 grid-cols-[minmax(0,7fr)_minmax(0,3fr)] gap-2">
            <Field label="Gatvė"><input className={inputCls} value={parts.street} onChange={e=>{const p={...parts,street:e.target.value};setParts(p);up("street",joinStreet(p.street,p.number));}} placeholder="Pavyzdžio g." autoFocus /></Field>
            <Field label="Namo nr."><AddressManualInput label="Namo nr." name="sa-object-house-number" value={parts.number} onChange={value=>{const p={...parts,number:value};setParts(p);up("street",joinStreet(p.street,p.number));}} placeholder="12A" maxLength={40}/></Field>
          </div>
          <Field label="Miestas"><SmartSelect className={inputCls} value={city.choice} onChange={e=>{const p={choice:e.target.value,custom:""};setCity(p);up("city",joinCity(p.choice,p.custom));}}>{["Kaunas","Kauno rajonas","Vilnius","Kitas"].map(c=><option key={c}>{c}</option>)}</SmartSelect></Field>
          {(city.choice==="Kitas"||city.choice==="Kauno rajonas")&&<Field label={city.choice==="Kitas"?"Miestas arba gyvenvietė":"Gyvenvietė"}><input className={inputCls} value={city.custom} onChange={e=>{const p={...city,custom:e.target.value};setCity(p);up("city",joinCity(p.choice,p.custom));}} placeholder="Įveskite pavadinimą"/></Field>}
          <div className="grid gap-3">
            <Field label="Valymo tipas">
              <SmartSelect className={inputCls} value={v.type} onChange={(e) => up("type", e.target.value as AddressInput["type"])}>
                {Object.entries(ADDRESS_TYPE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </SmartSelect>
            </Field>
            <label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={showCodes} onChange={e=>setShowCodes(e.target.checked)}/> Rodyti prieigos informaciją redaguojant</label>
          </div>
            <div className="sa-address-dates grid min-w-0 gap-2" data-testid="address-service-dates"><Field label="Aptarnavimo pradžia"><div className="sa-address-date-field"><CalendarDays className="sa-address-date-icon size-4" aria-hidden="true"/>{!v.serviceStartedAt&&<span className="sa-address-date-placeholder">Pasirinkite datą</span>}<input type="date" aria-label="Aptarnavimo pradžia" className={inputCls} data-empty={!v.serviceStartedAt} value={v.serviceStartedAt ?? ""} onChange={e=>up("serviceStartedAt",e.target.value || undefined)}/></div></Field>
            <Field label="Aptarnavimo pabaiga"><div className="sa-address-date-field"><CalendarDays className="sa-address-date-icon size-4" aria-hidden="true"/>{!v.serviceEndedAt&&<span className="sa-address-date-placeholder">Pasirinkite datą</span>}<input type="date" aria-label="Aptarnavimo pabaiga" className={inputCls} data-empty={!v.serviceEndedAt} value={v.serviceEndedAt ?? ""} onChange={e=>up("serviceEndedAt",e.target.value || undefined)}/></div></Field></div>
          </section>
          <div className="grid min-w-0 items-start gap-3" data-testid="address-service-groups"><div className={v.type==="abu"?"grid min-w-0 items-start gap-3 md:grid-cols-2":"grid min-w-0 gap-3"}>
            {v.type!=="teritorija"&&<div className="min-w-0 space-y-3 rounded-xl border p-3 sm:p-4"><h3 className="text-base font-semibold">Laiptinės</h3>
<Field label="Valymo kartai per savaitę">
      <SmartSelect className={inputCls} aria-label="Laiptinių valymo dažnumas" value={v.stairwellVisitsPerWeek ?? ""} onChange={e=>up("stairwellVisitsPerWeek", e.target.value ? Number(e.target.value) : undefined)}>
        <option value="">Nenurodyta</option>{Array.from({length:7},(_,i)=>i+1).map(n=><option key={n} value={n}>{n} k. per savaitę</option>)}
      </SmartSelect>
    </Field>
<p className="text-xs text-muted-foreground">Dažnumas informacinis – grafiko nesukuria.</p>
              <StairCountControls floors={v.buildingFloorCount===undefined?commonBuildingFloors({...v,entranceDetails:rows}):v.buildingFloorCount} override={v.stairMultiplier} onFloors={n=>up("buildingFloorCount",n)} onOverride={n=>up("stairMultiplier",n)}/>
              <p className="text-xs text-muted-foreground">Taikoma visoms namo laiptinėms.</p>
<div className="flex flex-wrap items-center gap-1.5" aria-label="Pasirinkite laiptinę" data-testid="address-entrance-toolbar">{rows.map(r=><div key={r.number} className="inline-flex items-center gap-0.5"><Button type="button" size="sm" className="min-h-11" variant={activeEntrance?.number===r.number?"default":"outline"} aria-expanded={activeEntrance?.number===r.number} onClick={()=>setSelectedEntrance(r.number)}>{r.number} laiptinė</Button>{activeEntrance?.number===r.number&&<Button type="button" size="icon" variant="outline" className="size-11 shrink-0 text-muted-foreground" aria-label={`Pašalinti ${r.number} laiptinę`} title={`Pašalinti ${r.number} laiptinę`} onClick={()=>{setRowsEdited(true);setSelectedEntrance(rows.find(x=>x.number!==r.number)?.number??null);setRows(old=>old.filter(x=>x.number!==r.number));}}><Trash2 className="size-4"/></Button>}</div>)}<Button type="button" variant="outline" size="icon" className="size-11 shrink-0 text-primary" aria-label="Pridėti laiptinę" title="Pridėti laiptinę" disabled={Array.from({length:10},(_,j)=>j+1).every(n=>rows.some(r=>r.number===n))} onClick={()=>{setRowsEdited(true);const number=Array.from({length:10},(_,j)=>j+1).find(n=>!rows.some(r=>r.number===n));if(number!==undefined){setRows(old=>[...old,{number,code:""}]);setSelectedEntrance(number);}}}><Plus className="size-5"/></Button></div>
              {address&&address.entranceDetails===undefined&&address.entrances>0&&!rowsEdited&&<p className="text-xs text-muted-foreground">Ankstesnis laiptinių skaičius: {address.entrances}. Pridėkite konkrečias laiptines; išsaugojus sąrašą skaičius bus atnaujintas.</p>}
              {rows.map((row,i)=>row.number===activeEntrance?.number?<div className="min-w-0 space-y-3 rounded-lg border p-3" key={row.number}><div className="flex items-end gap-2"><div className="min-w-0 flex-1"><Field label="Laiptinės numeris">
                <SmartSelect aria-label={`Laiptinė ${i+1}`} className={inputCls} value={row.number} onChange={e=>{setRowsEdited(true);const number=Number(e.target.value);setSelectedEntrance(number);setRows(old=>old.map((x,j)=>j===i?{...x,number}:x));}}>
                  {Array.from(new Set([...Array.from({length:10},(_,j)=>j+1),row.number])).sort((a,b)=>a-b).map(n=><option key={n} value={n} disabled={n!==row.number&&rows.some(x=>x.number===n)}>{n} laiptinė</option>)}
                </SmartSelect></Field></div>
</div><Field label="Laiptinės kodas"><AddressManualInput label={`Laiptinės kodas ${row.number}`} name={`sa-object-entry-${row.number}`} value={row.code} maxLength={250} placeholder="Kodas" masked={!showCodes} onChange={code=>{setRowsEdited(true);setRows(old=>old.map((x,j)=>j===i?{...x,code}:x));}}/>
</Field>
                <div className="grid gap-2">

                <Field label="Laiptinės vandens vieta"><input className={inputCls} maxLength={2000} value={row.waterLocation??""} onChange={e=>{setRowsEdited(true);const value=e.target.value;setRows(old=>old.map((x,j)=>j===i?{...x,waterLocation:value}:x));}}/></Field>
                <Field label="Laiptinės įrankių vieta"><input className={inputCls} maxLength={2000} value={row.toolLocation??""} onChange={e=>{setRowsEdited(true);const value=e.target.value;setRows(old=>old.map((x,j)=>j===i?{...x,toolLocation:value}:x));}}/></Field>
                <Field label="Laiptinės instrukcijos"><textarea className={textareaCls} rows={3} maxLength={8000} value={row.instructions??""} onChange={e=>{setRowsEdited(true);const value=e.target.value;setRows(old=>old.map((x,j)=>j===i?{...x,instructions:value}:x));}}/></Field>
                <Field label="Laiptinės pastabos"><textarea className={textareaCls} rows={2} maxLength={2000} value={row.notes??""} onChange={e=>{setRowsEdited(true);const value=e.target.value;setRows(old=>old.map((x,j)=>j===i?{...x,notes:value}:x));}}/></Field>
                </div>
              </div>:null)}

            </div>}
          <section className="min-w-0 space-y-3 rounded-xl border p-3 sm:p-4">
            <h3 className="text-base font-semibold">{v.type==="laiptine"?"Teritorijos plotas ir planas":"Teritorija"}</h3>
            {v.type!=="laiptine"&&<>
<Field label="Valymo kartai per savaitę">
      <SmartSelect className={inputCls} aria-label="Teritorijos valymo dažnumas" value={v.territoryVisitsPerWeek ?? ""} onChange={e=>up("territoryVisitsPerWeek", e.target.value ? Number(e.target.value) : undefined)}>
        <option value="">Nenurodyta</option>{Array.from({length:7},(_,i)=>i+1).map(n=><option key={n} value={n}>{n} k. per savaitę</option>)}
      </SmartSelect>
    </Field>
<p className="text-xs text-muted-foreground">Dažnumas informacinis – grafiko nesukuria.</p>
            <Field label="Teritorijos prieigos laiptinė"><SmartSelect className={inputCls} value={v.territoryEntranceNumber??""} onChange={e=>up("territoryEntranceNumber",e.target.value?Number(e.target.value):null)}><option value="">Nenurodyta</option>{territoryEntranceOptions(v,v.type==="teritorija"?(v.entranceDetails??[]):rows).map(n=><option key={n} value={n}>{n} laiptinė</option>)}</SmartSelect></Field>
            <Field label="Teritorijos įėjimo kodas"><AddressManualInput label="Teritorijos įėjimo kodas" name="sa-object-yard-entry" maxLength={250} value={v.territoryAccessCode??""} masked={!showCodes} onChange={value=>up("territoryAccessCode",value)}/></Field>
            <p className="text-xs text-muted-foreground">Individualus teritorijos kodas turi pirmenybę. Jei jis tuščias, naudojamas pasirinktos laiptinės kodas (jei įvestas).</p>
            <Field label="Teritorijos įrankių vieta"><input className={inputCls} maxLength={2000} value={v.territoryToolsLocation??""} onChange={e=>up("territoryToolsLocation",e.target.value)}/></Field>
            <Field label="Teritorijos instrukcijos"><textarea className={textareaCls} rows={3} maxLength={8000} value={v.territoryInstructions??""} onChange={e=>up("territoryInstructions",e.target.value)}/></Field>
          </>}
<div className="space-y-3 border-t pt-3"><h4 className="text-sm font-semibold">Plotas ir planas</h4>
            <Field label="Teritorijos plotas (m²)"><input type="number" inputMode="decimal" min={0} max={100000000} step="0.01" className={inputCls} value={v.territoryAreaM2??""} placeholder="Nenurodyta" onChange={e=>up("territoryAreaM2",e.target.value?Number(e.target.value):null)}/></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v.territoryAreaOutdated===true} onChange={e=>up("territoryAreaOutdated",e.target.checked)}/> Senas plotas – reikia atnaujinti</label>
            <Field label="Pastebėjimai"><textarea className={textareaCls} rows={2} maxLength={2000} value={v.territoryObservations??""} onChange={e=>up("territoryObservations",e.target.value)}/></Field>
            {open&&address&&!address.archivedAt&&<><ObjectPlanGallery key={address.id} addressId={address.id} embedded disabled={saving||busy} onBusyChange={mediaChanged}/><p className="text-xs text-muted-foreground">Plano nuotraukos išsaugomos atskirai iš karto. Atšaukus adreso redagavimą, įkeltos nuotraukos lieka.</p></>}{!address&&<PendingObjectPlanPicker files={planFiles} onChange={setPlanFiles} disabled={saving||busy} progress={planProgress}/>}
</div></section>
</div>            {address?.accessCode&&<Field label="Ankstesnis bendras durų kodas"><AddressManualInput label="Ankstesnis bendras durų kodas" name="sa-object-legacy-access" value={v.accessCode??""} maxLength={250} masked={!showCodes} onChange={value=>up("accessCode",value)}/></Field>}
</div>
          <section className="min-w-0 space-y-3 rounded-xl border p-3 sm:p-4"><h3 className="text-base font-semibold">Bendra namo informacija</h3><div className="grid min-w-0 items-start gap-3 sm:grid-cols-2" data-testid="address-building-information"><div className="min-w-0 space-y-3">            <Field label="Administratorius"><SmartSelect className={inputCls} value={v.propertyAdministrator??""} onChange={e=>up("propertyAdministrator",e.target.value as AddressInput["propertyAdministrator"])}><option value="">Nepasirinkta</option>{PROPERTY_ADMINISTRATORS.map(k=><option key={k} value={k}>{k}</option>)}</SmartSelect></Field>
            {v.propertyAdministrator==="Kita"&&<Field label="Administratoriaus pavadinimas"><input className={inputCls} maxLength={250} required value={v.propertyAdministratorOther??""} onChange={e=>up("propertyAdministratorOther",e.target.value)}/></Field>}
<Field label="Vandens vieta"><input className={inputCls} maxLength={2000} value={v.waterLocation??""} onChange={e=>up("waterLocation",e.target.value)}/></Field><Field label="Įrankių laikymo vieta"><input className={inputCls} maxLength={2000} value={v.toolLocation??""} onChange={e=>up("toolLocation",e.target.value)}/></Field>
          <Field label="Bendros valymo instrukcijos"><textarea className={textareaCls} value={v.instructions} onChange={(e) => up("instructions", e.target.value)} /></Field>
          <Field label="Pastabos"><textarea className={textareaCls} value={v.notes} onChange={(e) => up("notes", e.target.value)} /></Field></div><div className="min-w-0 space-y-3">            <Field label="Objekto būsena">
              <SmartSelect className={inputCls} value={v.status ?? "aktyvus"} onChange={e=>up("status",e.target.value as AddressInput["status"])}>
                {Object.entries(OBJECT_STATUS_LABEL).map(([key,label])=><option key={key} value={key}>{label}</option>)}
              </SmartSelect>
            </Field>
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-amber-300 bg-amber-50/60 p-3">
            <input type="checkbox" className="mt-1 size-5 accent-amber-600" checked={Boolean(v.isPriority)} onChange={e=>up("isPriority",e.target.checked)}/>
            <span><span className="block text-sm font-semibold text-amber-900">Prioritetinis objektas</span>
            <span className="block text-xs text-amber-800">Išskiriamas adresų ir darbų sąrašuose. Atskiro darbo skubumas nekeičiamas.</span></span>
          </label><AddressLocationPicker value={v} onChange={patchGps}/></div></div></section>
          <DialogFooter className="mt-3 flex flex-col-reverse gap-4 border-t pt-5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:gap-4 sm:space-x-0 [&>button]:min-h-11">
            <Button type="button" variant="outline" disabled={saving||mediaBusy} onClick={() => {if(!savingLock.current&&!mediaLock.current)onOpenChange(false)}}>Atšaukti</Button>
            <Button type="submit" aria-label="Išsaugoti adresą" disabled={busy||saving||mediaBusy}>{saving||busy||mediaBusy?<LoaderCircle aria-label="Vykdoma" className="size-4 motion-safe:animate-spin"/>:"Išsaugoti"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function JobFormDialog({
  open, onOpenChange, job, defaultAddressId, defaultDate, defaultType, defaultPersonId, defaultResponsibleId=defaultPersonId, onSaved, inspectionSource, manualSelection=false,planningOnly=false,embedded=false,taskMode=false,allowAdminTask=false,
}: {
  open: boolean; onOpenChange: (o: boolean) => void; job?: CoreJob; defaultAddressId?: string; defaultDate?: string; defaultType?: JobInput["type"]; defaultPersonId?:string; defaultResponsibleId?:string; onSaved?: (j: CoreJob) => void; inspectionSource?: CoreJob; manualSelection?:boolean; planningOnly?:boolean; embedded?:boolean; taskMode?:boolean; allowAdminTask?:boolean;
}) {
 const toast=useRouteToast(),ask=useAppConfirm();
  const {data:{addresses,people},busy,mutate}=useCoreData();
  const availableAddresses = addresses.filter(isAvailableJobAddress);
  const workerChoices=people.filter(p=>p.role==="darbuotojas" && (p.status==="aktyvus"||!inspectionSource&&(p.status==="atostogos"||p.id===job?.assignedPersonId))&&(!inspectionSource||(inspectionSource.assignedPersonId?p.id!==inspectionSource.assignedPersonId:p.name!==inspectionSource.worker)));
  const managers=people.filter(p=>p.role==="vadybininkas" && p.status!=="nebedirba");
  const defaultWorker=workerChoices.find(p=>p.id===defaultPersonId);
  const blank = (): JobInput => ({
    addressId: manualSelection?(availableAddresses.some(a=>a.id===defaultAddressId)?defaultAddressId!:""):selectDefaultJobAddressId(addresses, defaultAddressId),
    type: taskMode?"patikrinimas":defaultType ?? "laiptine",
    worker: taskMode?"":defaultWorker?.name??(inspectionSource||manualSelection?"":workerChoices[0]?.name ?? ""),
    assignedPersonId:taskMode?undefined:defaultWorker?.id??(inspectionSource||manualSelection?undefined:workerChoices[0]?.id),
    managerId: "",
    date: defaultDate ?? todayISO(),
    priority: "vidutine",
    instructions: "",
    status: "laukia",
    notes: ""
  });
  const [v,setV]=useState<JobInput>(blank);
  const [typeChosen,setTypeChosen]=useState(taskMode||!manualSelection);
  const [responsible,setResponsible]=useState(""),[checks,setChecks]=useState<string[]>([]);
  const selectedAddress=addresses.find(a=>a.id===v.addressId),entranceOptions=entranceNumbersFor(selectedAddress) as number[],selectedEntrances=v.entranceNumbers??[],stairSelectionLocked=!!job&&(hasWorkEvidence(job)||job.date<todayISO());
  const [saveState,setSaveState]=useState<"saved"|"dirty"|"saving"|"error">("saved");
  const baseline=useRef(""),revision=useRef(""),initialStatus=useRef<JobInput["status"]>("laukia"),lock=useRef(false);
  const fingerprint=(x:JobInput)=>JSON.stringify(jobPayload(x));
  useEffect(()=>{
    if(open){const next=job?{...job}:blank();setTypeChosen(taskMode||!!job||!manualSelection);setResponsible(taskMode&&(defaultResponsibleId===ADMIN_TASK_ID&&allowAdminTask||managers.some(p=>p.id===defaultResponsibleId))?defaultResponsibleId||"":"");setChecks([]);setV(next);baseline.current=fingerprint(next);revision.current=job?.updatedAt??"";initialStatus.current=next.status;setSaveState("saved");}
    // Reset only when opening a different card, not on server refresh during autosave.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[open,job?.id]);
  const dirty=fingerprint(v)!==baseline.current;
  const up=<K extends keyof JobInput>(k:K,val:JobInput[K])=>{setV(prev=>({...prev,[k]:val,...((k==="addressId"||k==="type")&&prev[k]!==val?{entranceNumbers:undefined}:{})}));setSaveState(prev=>prev==="saving"||prev==="error"?prev:"dirty");};
  const save=async(manual:boolean)=>{
    if(!open||lock.current||busy||(!manual&&(!job||!dirty||v.status!==initialStatus.current||saveState==="error")))return;
    if(job&&!dirty){setSaveState("saved");return;}
    const location=addresses.find(a=>a.id===v.addressId);
    if(inspectionSource&&(!v.assignedPersonId||!workerChoices.some(p=>p.id===v.assignedPersonId)||v.addressId!==inspectionSource.addressId||v.type!=="patikrinimas")){if(manual)toast.error("Pasirinkite kitą aktyvų darbuotoją patikrai.");return;}
    if(!typeChosen||!v.addressId||!isAvailableJobAddress(location)||!v.date||location?.gpsProtectionEnabled&&!hasConfirmedPin(location)){if(manual)toast.error("Patikrinkite aktyvų adresą, datą ir GPS vietą.");return;}
    const options=entranceNumbersFor(location);
    const needsSelection=isStairJob(v.type)&&options.length>0&&(!job||job.addressId!==v.addressId||job.type!==v.type||v.entranceNumbers!==undefined);
    if(needsSelection&&!selectedEntrances.length){if(manual)toast.error("Pasirinkite bent vieną laiptinę.");return;}
    if(taskMode&&(!responsible||responsible===ADMIN_TASK_ID&&!allowAdminTask||responsible!==ADMIN_TASK_ID&&!managers.some(p=>p.id===responsible)||!checks.length)){if(manual)toast.error("Pasirinkite atsakingą asmenį ir bent vieną patikrinimo punktą.");return;}
    const savedJob={...v,...(taskMode?{worker:"",assignedPersonId:undefined,managerId:responsible===ADMIN_TASK_ID?"":responsible}:{}),entranceNumbers:isStairJob(v.type)&&selectedEntrances.length?selectedEntrances:undefined,instructions:taskMode?taskInstructions({admin:responsible===ADMIN_TASK_ID,checks,instructions:v.instructions,addressInstructions:location?.instructions}):v.instructions.trim()||location?.instructions||""};
    lock.current=true;setSaveState("saving");
    try{const data=jobPayload(savedJob),result=await mutate("jobs",job?{action:"update",id:job.id,expectedUpdatedAt:revision.current,data}:{action:"create",data},job?undefined:()=>onOpenChange(false));
      if(job){if(typeof result.item?.updatedAt!=="string"||!result.item.updatedAt)throw Error("JOB_REVISION_UNCONFIRMED");revision.current=result.item.updatedAt;baseline.current=fingerprint(v);initialStatus.current=v.status;setSaveState("saved");}
      else{setSaveState("saved");toast.success(taskMode?"Užduotis sukurta":"Darbas sukurtas");onSaved?.(result.item);}
    }catch{setSaveState("error");toast.error("Darbo išsaugojimas nepatvirtintas. Patikrinkite duomenis prieš kartodami.");}
    finally{lock.current=false;}
  };
  useEffect(()=>{if(!open||!job||!dirty||busy||saveState==="saving"||saveState==="error"||v.status!==initialStatus.current)return;const timer=setTimeout(()=>void save(false),700);return()=>clearTimeout(timer);},[open,job?.id,v,busy,saveState]);
  const submit=(e:FormEvent)=>{e.preventDefault();void save(true);};
  const close=async()=>{if(lock.current)return;if(job&&dirty&&!(await ask({title:"Uždaryti neišsaugojus?",text:"Yra nepatvirtintų pakeitimų.",confirmLabel:"Uždaryti",confirmVariant:"destructive"})))return;if(!lock.current)onOpenChange(false);};

  const formContent=(
        <form onSubmit={submit} onBlur={e=>{if(job&&e.target instanceof HTMLElement&&e.target.matches("input,textarea,select")&&e.relatedTarget instanceof HTMLElement&&!e.relatedTarget.matches("button,[role=button]")&&!lock.current)void save(false);}} className="grid min-w-0 w-full max-w-full grid-cols-1 gap-4"><fieldset disabled={!job&&saveState==="saving"} className="contents">
          <div className={embedded?"hidden":"contents"}><Field label="Adresas">
            <SmartSelect className={inputCls} value={v.addressId} required disabled={Boolean(inspectionSource)} onChange={(e) => up("addressId", e.target.value)}>
              {availableAddresses.length === 0 ? <option value="">Nėra aktyvių adresų</option>:manualSelection&&<option value="">Pasirinkite adresą</option>}
              {job && v.addressId && !isAvailableJobAddress(addresses.find(a=>a.id===v.addressId)) &&
                <option value={v.addressId} disabled>Šio darbo adresas archyvuotas arba pašalintas</option>}
              {availableAddresses.map((a) => <option key={a.id} value={a.id}>{a.street}, {a.city}</option>)}
            </SmartSelect>
          </Field></div>
          {availableAddresses.length===0 && <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <p>Nėra aktyvių adresų. Darbą galėsite sukurti tik pridėję aktyvų adresą. Pašalinti adresai ir jų darbų istorija lieka išsaugoti.</p>
            <Link className="mt-2 inline-block font-semibold underline" to="/adresai" onClick={()=>onOpenChange(false)}>Eiti į adresus ir pridėti naują</Link>
          </div>}
          <div className="grid min-w-0 w-full grid-cols-1 gap-4 sm:grid-cols-2">
            {!taskMode&&<Field label="Tipas">
              <SmartSelect className={inputCls} value={typeChosen?v.type:""} required disabled={Boolean(inspectionSource)} onChange={(e) => {if(e.target.value){setTypeChosen(true);up("type",e.target.value as JobInput["type"]);}else setTypeChosen(false);}}>
                {manualSelection&&<option value="">Pasirinkite darbo tipą</option>}
                {Object.entries(JOB_TYPE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </SmartSelect>
            </Field>}
            {!taskMode&&typeChosen&&v.type==="kita"&&<JobNameTags value={v.jobName??""} onChange={name=>up("jobName",name)}/>}
            {!taskMode&&<Field label={inspectionSource||typeChosen&&v.type==="patikrinimas"?"Patikrą atliks":manualSelection?"Darbuotojas":"Valymo darbuotojas"}>
              <SmartSelect className={inputCls} value={v.assignedPersonId??""} required={Boolean(inspectionSource)} onChange={e=>{const p=workerChoices.find(x=>x.id===e.target.value);setV(prev=>({...prev,assignedPersonId:p?.id,worker:p?.name??""}));setSaveState(prev=>prev==="saving"||prev==="error"?prev:"dirty");}}>
                <option value="">Nepriskirtas</option>
                {workerChoices.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}
              </SmartSelect>
            </Field>}
            {typeChosen&&isStairJob(v.type)&&v.addressId&&<section className="min-w-0 space-y-2 rounded-lg border p-3 sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm">Kurias laiptines valyti?</strong><span className="text-sm text-muted-foreground">{selectedEntrances.length} iš {entranceOptions.length}</span></div>
              {entranceOptions.length===0?<p className="text-xs text-muted-foreground">Adrese laiptinių skaičius neįvestas. Kiekis negali būti nustatytas automatiškai.</p>:<><div className="grid max-h-60 grid-cols-5 gap-2 overflow-y-auto sm:grid-cols-8">{entranceOptions.map(n=><button type="button" key={n} disabled={stairSelectionLocked} aria-pressed={selectedEntrances.includes(n)} aria-label={n+" laiptinė"} onClick={()=>up("entranceNumbers",selectedEntrances.includes(n)?selectedEntrances.filter(x=>x!==n):[...selectedEntrances,n].sort((a,b)=>a-b))} className={"min-h-11 rounded-lg border text-sm font-semibold "+(selectedEntrances.includes(n)?"border-green-700 bg-green-700 text-white":"bg-card")}>{n}</button>)}</div><div className="flex flex-wrap gap-2"><Button type="button" size="sm" variant="outline" disabled={stairSelectionLocked} onClick={()=>up("entranceNumbers",entranceOptions)}>Pasirinkti visas</Button><Button type="button" size="sm" variant="ghost" disabled={stairSelectionLocked} onClick={()=>up("entranceNumbers",[])}>Atžymėti visas</Button></div></>}
              {job&&v.entranceNumbers===undefined&&<p className="text-xs text-muted-foreground">Ankstesnis darbas be individualaus pasirinkimo. Esama apimtis nekeičiama, kol nepasirinksite laiptinių.</p>}
              {stairSelectionLocked&&<p className="text-xs text-muted-foreground">Istorinė apimtis apsaugota nuo pakeitimų.</p>}
              {selectedEntrances.length>0&&<details className="rounded border p-2 text-sm"><summary className="cursor-pointer font-medium">Durų kodai · automatiškai iš adreso</summary>{selectedEntranceInfo(selectedAddress,selectedEntrances).map((r:any)=><div key={r.number} className="mt-2 border-t pt-2"><strong>{r.number} laiptinė</strong>{r.available?<>{r.code?<AccessCode code={r.code}/>:<p className="text-xs text-muted-foreground">Kodas neįvestas</p>}{r.floorCount&&<p className="text-xs">Aukštai: {r.floorCount}</p>}{r.waterLocation&&<p className="whitespace-pre-wrap break-words">Vanduo: {r.waterLocation}</p>}{r.toolLocation&&<p className="whitespace-pre-wrap break-words">Įrankiai: {r.toolLocation}</p>}{r.instructions&&<p className="whitespace-pre-wrap break-words text-xs"><strong>Instrukcijos: </strong>{r.instructions}</p>}{r.notes&&<p className="whitespace-pre-wrap text-xs">{r.notes}</p>}</>:<p className="text-xs text-muted-foreground">Anksčiau priskirta laiptinė; dabartinė adreso kortelė jos nebeturi.</p>}</div>)}</details>}
            </section>}
            {typeChosen&&["teritorija","abu"].includes(v.type)&&v.addressId&&(()=>{const access=territoryAccessInfo(selectedAddress,v.type,selectedEntrances);return access?<section className="rounded-lg border p-3 text-sm sm:col-span-2"><strong>Teritorijos prieiga</strong><p className="text-xs text-muted-foreground">{access.entranceNumber?access.entranceNumber+" laiptinė":access.source==="firstEntrance"?"1 laiptinė · automatiškai iš adreso":"Teritorijos kodas"}</p><AccessCode code={access.code}/></section>:null})()}
            {taskMode?<><Field label="Atsakingas asmuo"><SmartSelect className={inputCls} required value={responsible} onChange={x=>setResponsible(x.target.value)}><option value="">Pasirinkite atsakingą asmenį</option>{managers.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}{allowAdminTask&&<option value={ADMIN_TASK_ID}>Administratorius (rolė)</option>}</SmartSelect></Field><section className="space-y-2 rounded-lg border p-3 sm:col-span-2"><strong className="text-sm">Ką patikrinti?</strong>{TASK_CHECKLIST.map((item:string)=><label key={item} className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-primary" checked={checks.includes(item)} onChange={()=>setChecks(prev=>prev.includes(item)?prev.filter(x=>x!==item):[...prev,item])}/>{item}</label>)}</section></>:<Field label="Atsakingas vadybininkas">
              <SmartSelect className={inputCls} value={isAdminResponsible(v)?ADMIN_TASK_ID:v.managerId ?? ""} onChange={e=>{const admin=e.target.value===ADMIN_TASK_ID;setV(prev=>({...prev,managerId:admin?undefined:e.target.value||undefined,instructions:withAdminResponsibility(prev.instructions,admin)}));setSaveState(prev=>prev==="saving"||prev==="error"?prev:"dirty");}}>
                <option value="">Nepriskirta</option>
                {managers.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
                {allowAdminTask&&<option value={ADMIN_TASK_ID}>Administratorius</option>}
              </SmartSelect>
            </Field>}
            <Field label="Suplanuota data"><input type="date" className={inputCls} value={v.date} onChange={(e) => up("date", e.target.value)} /></Field>
            <Field label="Prioritetas">
              <SmartSelect className={inputCls} value={v.priority} onChange={(e) => up("priority", e.target.value as JobInput["priority"])}>
                {Object.entries(PRIORITY_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </SmartSelect>
            </Field>
            {planningOnly?<Field label="Būsena"><p className="min-h-10 rounded-md border bg-muted/40 px-3 py-2 text-sm">{STATUS_LABEL[v.status]} · keičiama skiltyje „Darbai“</p></Field>:<Field label="Būsena">
              <SmartSelect className={inputCls} value={v.status} disabled={Boolean(inspectionSource)} onChange={(e) => up("status", e.target.value as JobInput["status"])}>
                {Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </SmartSelect>
            </Field>}
          </div>
          {addresses.find(a=>a.id===v.addressId)?.gpsProtectionEnabled&&<p className="rounded-lg border p-3 text-xs text-muted-foreground">Šiam objektui įjungta GPS apsauga (50 m). Nustatymas valdomas tik objekto kortelėje.</p>}
          <Field label="Instrukcijos" hint="Palikus tuščią – naudojamos adreso instrukcijos.">
            <textarea className={textareaCls} value={v.instructions} onChange={(e) => up("instructions", e.target.value)} />
          </Field>
          <Field label="Pastabos"><textarea className={textareaCls} value={v.notes} onChange={(e) => up("notes", e.target.value)} /></Field>
          </fieldset><DialogFooter className="mt-3 border-t pt-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:gap-3">
            <Button type="button" variant="outline" disabled={saveState==="saving"} onClick={close}>{job?"Uždaryti":"Atšaukti"}</Button>
            <Button type="submit" aria-live="polite" variant={saveState==="error"?"destructive":"default"} className={job&&!dirty&&saveState==="saved"?"bg-primary/10 text-primary hover:bg-primary/10":undefined} disabled={busy||saveState==="saving"||availableAddresses.length===0||!typeChosen||!v.addressId||taskMode&&(!responsible||!checks.length)||!!job&&!dirty}>{saveState==="saving"?<><LoaderCircle className="animate-spin"/> Išsaugoma…</>:saveState==="error"?<><AlertCircle/> Nepatvirtinta – patikrinti prieš kartojant</>:job&&!dirty?<><CheckCircle2/> Visi pakeitimai išsaugoti</>:job?<>{v.status!==initialStatus.current?"Išsaugoti būseną":"Neišsaugoti pakeitimai"}</>:"Išsaugoti"}</Button>
          </DialogFooter>
        </form>
  );
  if(embedded)return formContent;
  return (
    <Dialog open={open} onOpenChange={o=>{if(o)onOpenChange(true);else void close();}}>
      <DialogContent className="sa-job-dialog max-h-[90dvh] min-w-0 overflow-x-hidden overflow-y-auto overscroll-x-none px-4 py-6 sm:px-6">
        <DialogHeader className="min-w-0">
          <DialogTitle>{inspectionSource?"Planuoti patikrą":job ? "Redaguoti darbą" : manualSelection?"Planuoti darbą":"Naujas darbas"}</DialogTitle>
          <DialogDescription>{inspectionSource?"Pasirinkite kitą darbuotoją ir patikros datą. Pirminis darbas nekeičiamas.":"Neužbaigti darbai automatiškai perkeliami į šiandieną."}</DialogDescription>
        </DialogHeader>
        {formContent}

      </DialogContent>
    </Dialog>
  );
}