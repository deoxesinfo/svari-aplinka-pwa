import {useState} from "react";
import {Link} from "@tanstack/react-router";
import {Button} from "@/components/ui/button";
import {DAYS,formatDays,travelModes} from "@/lib/assignment-labels";
import {employeeWeekPlan} from "@/lib/employee-week-plan.mjs";
import type {CoreAddress,CoreSchedule} from "@/lib/core-data";
export function EmployeeAssignments({rules,addresses}:{rules:CoreSchedule[];addresses:CoreAddress[]}){
 const [day,setDay]=useState<number|null>(null);
 const total=employeeWeekPlan(rules,addresses,null),view=employeeWeekPlan(rules,addresses,day);
 const other=rules.filter(r=>addresses.some(a=>a.id===r.address_id&&!a.deletedAt)&&(!r.active||r.recurrence!=="weekly"||!addresses.some(a=>a.id===r.address_id&&!a.archivedAt&&a.status!=="sustabdytas"&&a.status!=="nebeaptarnaujamas")));
 return <details className="mt-3 rounded-lg border p-3">
  <summary className="cursor-pointer text-sm font-semibold">Priskirti objektai ir grafikas ({total.objectCount})</summary>
  <div className="mt-3 grid grid-cols-3 gap-2 text-sm"><div className="rounded-md bg-muted/40 p-2"><strong className="block text-lg">{total.objectCount}</strong><span>Objektai</span></div><div className="rounded-md bg-muted/40 p-2"><strong className="block text-lg">{total.weeklyVisits}</strong><span>Darbai/sav.</span></div><div className="rounded-md bg-muted/40 p-2"><strong className="block text-lg">{total.workDays}</strong><span>Dienos/sav.</span></div></div>
  <p className="my-2 text-xs text-muted-foreground">Nuolatiniai savaitiniai priskyrimai; faktiniai darbai ir datos – kalendoriuje.</p>
  <div className="flex flex-wrap gap-1" aria-label="Savaitės diena"><Button type="button" size="sm" variant={day===null?"default":"outline"} aria-pressed={day===null} onClick={()=>setDay(null)}>Visi</Button>{DAYS.map((d,i)=><Button key={d} type="button" size="sm" variant={day===i+1?"default":"outline"} aria-pressed={day===i+1} onClick={()=>setDay(i+1)}>{d}</Button>)}</div>
  <p className="my-2 text-xs text-muted-foreground" role="status">Rodomi {view.rows.length} objektai.</p>
  <div className="space-y-2">{view.rows.map((row:{addressId:string;services:Record<"laiptine"|"teritorija",number[]>})=>{const address=addresses.find(a=>a.id===row.addressId);if(!address)return null;const full=total.rows.find((x:{addressId:string})=>x.addressId===row.addressId);return <div key={row.addressId} className="rounded-lg border p-3 text-sm"><Link to="/adresai/$addressId" params={{addressId:address.id}} className="font-semibold text-primary underline">{address.street}, {address.city}</Link>{(["laiptine","teritorija"] as const).filter(service=>row.services[service].length>0).map(service=>{const dates:number[]=full?.services[service]||[];return <div className="mt-2" key={service}><p>{service==="laiptine"?"Laiptinių":"Teritorijos"} valymas · {dates.length} k./sav.</p><div className="mt-1 grid grid-cols-7 gap-1">{DAYS.map((d,i)=><span key={d} className={"rounded px-1 py-1 text-center text-xs "+(dates.includes(i+1)?"bg-primary text-primary-foreground":"bg-muted text-muted-foreground")}>{d}</span>)}</div></div>})}</div>})}{!view.rows.length&&<p className="text-sm text-muted-foreground">Šiam filtrui nuolatinių darbų nepriskirta.</p>}</div>
  {day===null&&other.length>0&&<div className="mt-3 space-y-2"><h4 className="text-sm font-semibold">Vienkartiniai arba neaktyvūs priskyrimai</h4>{other.map(r=>{const a=addresses.find(x=>x.id===r.address_id);return <div key={r.id} className="rounded-md bg-muted/40 p-2 text-xs">{a?<Link to="/adresai/$addressId" params={{addressId:a.id}} className="font-semibold text-primary underline">{a.street}, {a.city}</Link>:<strong>Objektas nepasiekiamas</strong>}<p>{r.service_types.map(t=>t==="laiptine"?"Laiptinės":"Teritorija").join(" + ")} · {r.recurrence==="once"?r.single_date:[formatDays(r.stair_days),formatDays(r.yard_days)].filter(Boolean).join(" / ")} · {r.active?"Aktyvus grafikas":"Sustabdytas"}</p><p>{travelModes[r.travel_mode]}</p></div>})}</div>}
 </details>;
}
