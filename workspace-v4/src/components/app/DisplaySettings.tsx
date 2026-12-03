import {useEffect,useState} from "react";
import {Button} from "@/components/ui/button";
import {Minus,Plus,RotateCcw} from "lucide-react";
import {useWorkspace} from "@/lib/workspace";
import {readTextSize,saveTextSize} from "@/lib/display-size.mjs";
export function DisplaySettings(){
 const {session}=useWorkspace();const user=session.user.id;
 const [size,setSize]=useState(()=>readTextSize(user,window.localStorage));
 useEffect(()=>{setSize(readTextSize(user,window.localStorage));},[user]);
 const change=(n:number)=>setSize(saveTextSize(user,n,window.localStorage,document.documentElement));
 return <section className="card-surface mb-5 space-y-3 p-4"><h2 className="font-semibold">Vaizdo nustatymai</h2><p className="text-sm text-muted-foreground">Teksto dydis šiame įrenginyje</p><div className="flex items-center justify-between gap-3"><Button variant="outline" aria-label="Sumažinti tekstą" disabled={size<=90} onClick={()=>change(size-10)}><Minus/></Button><strong className="text-xl tabular-nums">{size}%</strong><Button variant="outline" aria-label="Padidinti tekstą" disabled={size>=150} onClick={()=>change(size+10)}><Plus/></Button></div><p className="rounded-lg bg-muted p-3 text-sm">Pavyzdys: šiandienos darbai ir pranešimai</p><Button variant="outline" onClick={()=>change(100)}><RotateCcw/> Atkurti 100 %</Button></section>;
}
