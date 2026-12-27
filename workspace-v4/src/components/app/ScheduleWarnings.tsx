import {AlertTriangle,ChevronDown,ChevronRight} from "lucide-react";
import type {ScheduleWarning} from "@/lib/core-data";
import type {ReactNode} from "react";
export function ScheduleWarnings({warnings,renderAction}:{warnings:ScheduleWarning[];renderAction:(w:ScheduleWarning)=>ReactNode}){
 if(!warnings.length)return null;
 return <details className="group mb-3 rounded-xl border border-amber-400 bg-amber-50 text-amber-950">
  <summary className="flex cursor-pointer list-none items-center gap-2 p-3 font-semibold [&::-webkit-details-marker]:hidden"><AlertTriangle className="size-5 shrink-0 text-amber-700"/><span className="min-w-0 flex-1">Sistemos įspėjimai ({warnings.length})</span><ChevronDown className="size-4 shrink-0 group-open:rotate-180"/></summary>
  <div className="space-y-2 border-t border-amber-200 p-3">
   {warnings.map(w=><div key={w.id} className="flex items-start gap-2 rounded-lg bg-white p-3 text-sm"><div className="min-w-0 flex-1"><strong className="block break-words">{w.title}</strong><p className="mt-1 break-words">{w.description}</p></div>{renderAction(w)}</div>)}
  </div>
 </details>;
}
export function WarningOpenIcon(){return <ChevronRight className="size-5 shrink-0"/>;}
