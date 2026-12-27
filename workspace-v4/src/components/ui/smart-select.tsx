import {useEffect,useId,useLayoutEffect,useRef,useState,type ComponentPropsWithoutRef,type KeyboardEvent} from "react";
import {dropdownPosition} from "./smart-select-position.mjs";
import {ChevronDown,Check} from "lucide-react";
type Props=ComponentPropsWithoutRef<"select">;
type Choice={value:string;label:string;disabled:boolean};
// Native select remains the form source (including required, name and uncontrolled values).
// A top-layer popover stays in the dialog DOM (focus trap), outside its clipping/transform context.
export function SmartSelect({children,className,style,id,disabled,onInvalid,...props}:Props){
 const uid=useId(),listId=uid+"-list",trigger=useRef<HTMLButtonElement>(null),native=useRef<HTMLSelectElement>(null),root=useRef<HTMLSpanElement>(null),list=useRef<HTMLSpanElement>(null);
 const supportsPopover=typeof HTMLElement!=="undefined"&&typeof HTMLElement.prototype.showPopover==="function";
 const [open,setOpen]=useState(false),[view,setView]=useState<{value:string;choices:Choice[]}>({value:"",choices:[]});
 const sync=()=>{const el=native.current;if(!el)return;const next={value:el.value,choices:Array.from(el.options,o=>({value:o.value,label:o.label,disabled:o.disabled||o.parentElement instanceof HTMLOptGroupElement&&o.parentElement.disabled}))};setView(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);};
 useLayoutEffect(sync);
 useEffect(()=>{const form=native.current?.form;if(!form)return;const reset=()=>requestAnimationFrame(sync);form.addEventListener("reset",reset);return()=>form.removeEventListener("reset",reset);},[]);
 useLayoutEffect(()=>{
  if(!open||!supportsPopover)return;
  const panel=list.current,anchor=root.current;if(!panel||!anchor)return;
  const viewport=window.visualViewport;
  const position=()=>{
   const r=anchor.getBoundingClientRect();
   const v={left:viewport?.offsetLeft??0,top:viewport?.offsetTop??0,width:viewport?.width??window.innerWidth,height:viewport?.height??window.innerHeight};
   // Close when the trigger has scrolled out of its visible dialog/window region.
   const dialog=anchor.closest('[role="dialog"],[role="alertdialog"]')?.getBoundingClientRect();
   if(r.width===0||r.height===0||r.bottom<=Math.max(v.top,dialog?.top??v.top)||r.top>=Math.min(v.top+v.height,dialog?.bottom??v.top+v.height)){setOpen(false);return;}
   const pos=dropdownPosition(r,v);
   Object.assign(panel.style,{left:pos.left+"px",top:pos.top+"px",width:pos.width+"px",maxHeight:pos.maxHeight+"px",transform:pos.above?"translateY(-100%)":"none"});
  };
  panel.showPopover();position();
  const outside=(e:PointerEvent)=>{if(e.target instanceof Node&&!anchor.contains(e.target))setOpen(false);};
  const moved=(e:Event)=>{if(e.target instanceof Node&&panel.contains(e.target))return;position();};
  const observer=typeof ResizeObserver==="undefined"?null:new ResizeObserver(position);observer?.observe(anchor);
  document.addEventListener("pointerdown",outside,true);window.addEventListener("scroll",moved,true);window.addEventListener("resize",position);viewport?.addEventListener("resize",position);viewport?.addEventListener("scroll",position);
  return()=>{observer?.disconnect();document.removeEventListener("pointerdown",outside,true);window.removeEventListener("scroll",moved,true);window.removeEventListener("resize",position);viewport?.removeEventListener("resize",position);viewport?.removeEventListener("scroll",position);if(panel.matches(":popover-open"))panel.hidePopover();};
 },[open,supportsPopover]);
 useEffect(()=>{if(disabled)setOpen(false);},[disabled]);
 const close=()=>{setOpen(false);trigger.current?.focus({preventScroll:true});};
 const choose=(value:string)=>{const el=native.current;if(!el||disabled||!view.choices.some(o=>o.value===value&&!o.disabled))return;if(el.value!==value){el.value=value;el.dispatchEvent(new Event("change",{bubbles:true}));}sync();close();};
 const focusOption=(delta:number)=>{const entries=Array.from(list.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")??[]);if(!entries.length)return;const i=entries.indexOf(document.activeElement as HTMLButtonElement);entries[i<0?(delta>0?0:entries.length-1):(i+delta+entries.length)%entries.length]?.focus();};
 const keyboard=(e:KeyboardEvent)=>{if(e.key==="Escape"&&open){e.preventDefault();e.stopPropagation();close();}else if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();if(!open){setOpen(true);requestAnimationFrame(()=>focusOption(e.key==="ArrowDown"?1:-1));}else focusOption(e.key==="ArrowDown"?1:-1);}else if(e.key==="Tab"&&open){trigger.current?.focus({preventScroll:true});setOpen(false);}};
 if(!supportsPopover||props.multiple||(props.size??1)>1)return <select {...props} id={id} disabled={disabled} onInvalid={onInvalid} className={className} style={style}>{children}</select>;
 return <span ref={root} className={"sa-smart-select "+(className??"")} style={style} data-open={open} data-disabled={Boolean(disabled)} data-sa-editing={open?"true":undefined} onKeyDown={keyboard}>
  <button ref={trigger} id={id} type="button" className="sa-smart-select-trigger" disabled={disabled} aria-label={props["aria-label"]} aria-labelledby={props["aria-labelledby"]} aria-describedby={props["aria-describedby"]} aria-haspopup="listbox" aria-expanded={open} aria-required={props.required||undefined} aria-controls={open?listId:undefined} onClick={e=>{e.preventDefault();setOpen(v=>!v);}}>
   <span className="min-w-0 flex-1 truncate text-left">{view.choices.find(o=>o.value===view.value)?.label??"Pasirinkti"}</span><ChevronDown className={"size-4 shrink-0 "+(open?"rotate-180":"")}/>
  </button>
  <select {...props} ref={native} disabled={disabled} className="sa-smart-select-native" aria-hidden="true" tabIndex={-1} onInvalid={e=>{e.preventDefault();onInvalid?.(e);setOpen(true);trigger.current?.focus();}}>{children}</select>
  {open&&<span ref={list} id={listId} role="listbox" aria-label={props["aria-label"]??"Pasirinkimai"} popover="manual" className="sa-smart-select-list">{view.choices.map((o,i)=><button type="button" key={o.value+":"+i} role="option" aria-selected={o.value===view.value} disabled={o.disabled} onClick={e=>{e.preventDefault();e.stopPropagation();choose(o.value);}}><span>{o.label}</span>{o.value===view.value&&<Check className="size-4 shrink-0"/>}</button>)}</span>}
 </span>;
}
