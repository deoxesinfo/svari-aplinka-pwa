import {useEffect,useId,useLayoutEffect,useRef,useState,type ComponentPropsWithoutRef,type KeyboardEvent} from "react";
import {ChevronDown,Check} from "lucide-react";
type Props=ComponentPropsWithoutRef<"select">;
type Choice={value:string;label:string;disabled:boolean};
// Native select remains the form source (including required, name and uncontrolled values).
// One accessible in-flow list opens immediately under its trigger, inside the existing dialog.
export function SmartSelect({children,className,style,id,disabled,onInvalid,...props}:Props){
 const uid=useId(),listId=uid+"-list",trigger=useRef<HTMLButtonElement>(null),native=useRef<HTMLSelectElement>(null),root=useRef<HTMLSpanElement>(null),list=useRef<HTMLSpanElement>(null);
 const [open,setOpen]=useState(false),[view,setView]=useState<{value:string;choices:Choice[]}>({value:"",choices:[]});
 const sync=()=>{const el=native.current;if(!el)return;const next={value:el.value,choices:Array.from(el.options,o=>({value:o.value,label:o.label,disabled:o.disabled||o.parentElement instanceof HTMLOptGroupElement&&o.parentElement.disabled}))};setView(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);};
 useLayoutEffect(sync);
 useEffect(()=>{const form=native.current?.form;if(!form)return;const reset=()=>requestAnimationFrame(sync);form.addEventListener("reset",reset);return()=>form.removeEventListener("reset",reset);},[]);
 useEffect(()=>{if(!open)return;root.current?.scrollIntoView({block:"nearest",inline:"nearest"});const outside=(e:PointerEvent)=>{if(e.target instanceof Node&&!root.current?.contains(e.target))setOpen(false);};document.addEventListener("pointerdown",outside,true);return()=>document.removeEventListener("pointerdown",outside,true);},[open]);
 useEffect(()=>{if(disabled)setOpen(false);},[disabled]);
 const close=()=>{setOpen(false);trigger.current?.focus({preventScroll:true});};
 const choose=(value:string)=>{const el=native.current;if(!el||disabled||!view.choices.some(o=>o.value===value&&!o.disabled))return;if(el.value!==value){el.value=value;el.dispatchEvent(new Event("change",{bubbles:true}));}sync();close();};
 const focusOption=(delta:number)=>{const entries=Array.from(list.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")??[]);if(!entries.length)return;const i=entries.indexOf(document.activeElement as HTMLButtonElement);entries[i<0?(delta>0?0:entries.length-1):(i+delta+entries.length)%entries.length]?.focus();};
 const keyboard=(e:KeyboardEvent)=>{if(e.key==="Escape"&&open){e.preventDefault();e.stopPropagation();close();}else if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();if(!open){setOpen(true);requestAnimationFrame(()=>focusOption(e.key==="ArrowDown"?1:-1));}else focusOption(e.key==="ArrowDown"?1:-1);}else if(e.key==="Tab"&&open){setOpen(false);}};
 if(props.multiple||(props.size??1)>1)return <select {...props} id={id} disabled={disabled} onInvalid={onInvalid} className={className} style={style}>{children}</select>;
 return <span ref={root} className={"sa-smart-select "+(className??"")} style={style} data-open={open} data-disabled={Boolean(disabled)} data-sa-editing={open?"true":undefined} onKeyDown={keyboard}>
  <button ref={trigger} id={id} type="button" className="sa-smart-select-trigger" disabled={disabled} aria-label={props["aria-label"]} aria-labelledby={props["aria-labelledby"]} aria-describedby={props["aria-describedby"]} aria-haspopup="listbox" aria-expanded={open} aria-required={props.required||undefined} aria-controls={open?listId:undefined} onClick={e=>{e.preventDefault();setOpen(v=>!v);}}>
   <span className="min-w-0 flex-1 truncate text-left">{view.choices.find(o=>o.value===view.value)?.label??"Pasirinkti"}</span><ChevronDown className={"size-4 shrink-0 "+(open?"rotate-180":"")}/>
  </button>
  <select {...props} ref={native} disabled={disabled} className="sa-smart-select-native" aria-hidden="true" tabIndex={-1} onInvalid={e=>{e.preventDefault();onInvalid?.(e);setOpen(true);trigger.current?.focus();}}>{children}</select>
  {open&&<span ref={list} id={listId} role="listbox" aria-label={props["aria-label"]??"Pasirinkimai"} className="sa-smart-select-list">{view.choices.map((o,i)=><button type="button" key={o.value+":"+i} role="option" aria-selected={o.value===view.value} disabled={o.disabled} onClick={e=>{e.preventDefault();choose(o.value);}}><span>{o.label}</span>{o.value===view.value&&<Check className="size-4 shrink-0"/>}</button>)}</span>}
 </span>;
}
