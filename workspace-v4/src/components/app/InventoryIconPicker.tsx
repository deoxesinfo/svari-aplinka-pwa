import {useState} from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {Check,ChevronRight,Search} from "lucide-react";
import {Button} from "@/components/ui/button";
import {InventoryIconArt} from "./InventoryIconArt";
import {inventoryIconCatalog,inventoryIconGroups,filterInventoryIcons} from "@/lib/inventory-icon-catalog.mjs";
export function InventoryIconPicker({value="package"}:{value?:string}){
 const [selected,setSelected]=useState(value),[draft,setDraft]=useState(value),[open,setOpen]=useState(false),[query,setQuery]=useState(""),[group,setGroup]=useState("all");
 const entry=inventoryIconCatalog.find(x=>x.id===selected),rows=filterInventoryIcons(group,query);
 return <div className="min-w-0 space-y-1">
 <span className="block text-xs font-medium text-muted-foreground">Ikonėlė</span>
 <input type="hidden" name="icon" value={selected}/>
 <Dialog.Root open={open} onOpenChange={next=>{if(next){setDraft(selected);setQuery("");setGroup("all");}setOpen(next);}}>
 <Dialog.Trigger asChild><button type="button" className="flex w-full min-w-0 items-center gap-3 rounded-lg border bg-background p-2 text-left text-sm"><span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg [&>*]:size-10"><InventoryIconArt icon={selected}/></span><span className="min-w-0 flex-1 break-words">{entry?.label??"Pasirinkti ikonėlę"}</span><ChevronRight className="size-4 shrink-0"/></button></Dialog.Trigger>
 <Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-[79] bg-black/40"/><Dialog.Content className="fixed inset-x-0 bottom-0 z-[80] mx-auto flex h-[min(88dvh,760px)] max-h-[92dvh] w-full max-w-2xl flex-col gap-3 overflow-hidden rounded-t-2xl border bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl sm:inset-x-auto sm:left-1/2 sm:top-1/2 sm:bottom-auto sm:w-[min(94vw,42rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl" onKeyDown={e=>{if(e.key==="Enter"&&e.target instanceof HTMLInputElement)e.preventDefault();}}>
 <div className="flex shrink-0 items-center justify-between gap-2"><Dialog.Title className="text-xl font-bold">Pasirinkti ikonėlę</Dialog.Title><Dialog.Close asChild><Button type="button" variant="ghost" size="sm">Uždaryti</Button></Dialog.Close></div>
 <Dialog.Description className="sr-only">Pasirinkite miniatiūrą iš vietinio katalogo.</Dialog.Description>
 <label className="flex shrink-0 items-center gap-2 rounded-lg border bg-background px-3 py-2"><Search className="size-4 shrink-0 text-muted-foreground"/><input type="search" aria-label="Ieškoti ikonėlės" placeholder="Ieškoti ikonėlės..." className="min-w-0 flex-1 bg-transparent text-sm outline-none" value={query} onChange={e=>setQuery(e.target.value)}/></label>
 <div className="flex shrink-0 gap-1 overflow-x-auto pb-1" aria-label="Ikonėlių kategorijos">{inventoryIconGroups.map(g=><button type="button" key={g.id} aria-pressed={group===g.id} className={"flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium "+(group===g.id?"bg-primary text-primary-foreground":"bg-muted text-foreground")} onClick={()=>setGroup(g.id)}>{g.label}</button>)}</div>
 <div key={group+":"+query} className="min-h-0 flex-1 overflow-y-auto overscroll-contain"><div className="grid grid-cols-4 gap-1.5 min-[380px]:grid-cols-5 sm:gap-2">{rows.map(item=><button type="button" key={item.id} aria-pressed={draft===item.id} className={"relative flex min-w-0 flex-col items-center gap-1 rounded-xl border p-1 text-center text-[10px] sm:p-2 sm:text-xs "+(draft===item.id?"border-primary ring-2 ring-primary":"border-border")} onClick={()=>setDraft(item.id)}>{draft===item.id&&<span className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground"><Check className="size-3"/></span>}<span className="grid size-10 place-items-center min-[380px]:size-11 sm:size-14 [&>*]:size-full"><InventoryIconArt icon={item.id}/></span><span className="w-full hyphens-auto break-words leading-tight">{item.label}</span></button>)}</div>{!rows.length&&<p className="p-5 text-center text-sm text-muted-foreground">Ikonėlių nerasta.</p>}</div>
 <Button type="button" className="w-full shrink-0" disabled={!inventoryIconCatalog.some(x=>x.id===draft)} onClick={()=>{setSelected(draft);setOpen(false);}}><Check className="size-4"/> Pasirinkti</Button>
 </Dialog.Content></Dialog.Portal></Dialog.Root></div>;
}
