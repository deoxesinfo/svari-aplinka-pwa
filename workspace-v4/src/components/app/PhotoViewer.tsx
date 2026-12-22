import {photoLocationLabel} from "@/lib/photo-location-tags.mjs";
import {useEffect,useRef,useState,type PointerEvent as ReactPointerEvent} from "react";
import {ChevronLeft,ChevronRight,Minus,Plus,Maximize2,Minimize2,Images,Info,X} from "lucide-react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {Dialog,DialogTitle,DialogDescription} from "@/components/ui/dialog";
import {Button} from "@/components/ui/button";
import {PHOTO_TAG_LABEL} from "@/lib/types";
import {fmtDateTime} from "@/lib/dates";
import {clampZoom,panBounds,boundPan,swipeDirection,photoInfo} from "@/lib/photo-viewer-contract.mjs";

export type ViewerPhoto={id:string;jobId:string;addressId:string;tag:keyof typeof PHOTO_TAG_LABEL;createdAt:string;trashedAt:string|null;byteSize:number;thumbByteSize:number;width:number;height:number;mimeType:string;thumbMimeType:string;purgePending?:boolean;displayLabel?:string;area?:"laiptine"|"teritorija";entranceNumber?:number};
type Point={x:number;y:number};
type Transform={zoom:number;x:number;y:number};
const initial={zoom:1,x:0,y:0};
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const midpoint=(a:Point,b:Point)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});

// Only short-lived, session-scoped object URLs for the selected image and its neighbors.
export function PhotoViewer({photos,selected,onSelect,onClose,fullUrl,failed,onRetry}:{photos:ViewerPhoto[];selected:ViewerPhoto;onSelect:(p:ViewerPhoto)=>void;onClose:()=>void;fullUrl?:string;failed:boolean;onRetry:()=>void}){
 const index=photos.findIndex(p=>p.id===selected.id);
 const [fullScreen,setFullScreen]=useState(false);
 const [showInfo,setShowInfo]=useState(false);
 const [desktop,setDesktop]=useState(()=>window.matchMedia('(min-width: 641px) and (hover: hover) and (pointer: fine)').matches);
 useEffect(()=>{const q=window.matchMedia('(min-width: 641px) and (hover: hover) and (pointer: fine)');const change=()=>{setDesktop(q.matches);if(!q.matches)setFullScreen(false);};q.addEventListener('change',change);return()=>q.removeEventListener('change',change)},[]);
 const currentId=selected.id;
 const navigate=(dir:number)=>{const p=photos[index+dir];if(p)onSelect(p)};
 return <Dialog open onOpenChange={v=>{if(!v)onClose()}}>
  <DialogPrimitive.Portal>
   <DialogPrimitive.Overlay className="fixed inset-0 z-[70] bg-black/90"/>
   <DialogPrimitive.Content className={"sa-photo-modal fixed z-[71] flex flex-col overflow-hidden bg-black text-white outline-none "+(fullScreen?"sa-photo-immersive":"sa-photo-window")}
    onKeyDown={e=>{if((e.target as HTMLElement).tagName==="INPUT")return;if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();navigate(e.key==="ArrowLeft"?-1:1);}else if(desktop&&e.key.toLowerCase()==="f"){e.preventDefault();setFullScreen(v=>!v);}}}>
    <DialogTitle className="sr-only">Nuotrauka · {(selected.displayLabel??[photoLocationLabel(selected),PHOTO_TAG_LABEL[selected.tag]].filter(Boolean).join(" · "))}</DialogTitle>
    <DialogDescription className="sr-only">{fmtDateTime(selected.createdAt)} · {photoInfo(selected)}</DialogDescription>
    <PhotoStage key={currentId} photo={selected} fullUrl={fullUrl} failed={failed} onRetry={onRetry} fullScreen={fullScreen} toggleFull={()=>{if(desktop)setFullScreen(v=>!v);}} desktop={desktop} index={index} total={photos.length} navigate={navigate} showInfo={showInfo} toggleInfo={()=>setShowInfo(v=>!v)}/>
    <DialogPrimitive.Close asChild><button type="button" className="sa-photo-floating sa-photo-close" aria-label="Uždaryti nuotrauką"><X className="size-5"/></button></DialogPrimitive.Close>
   </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
 </Dialog>;
}
function PhotoStage({photo,fullUrl,failed,onRetry,fullScreen,toggleFull,index,total,navigate,desktop,showInfo,toggleInfo}:{photo:ViewerPhoto;fullUrl?:string;failed:boolean;onRetry:()=>void;fullScreen:boolean;toggleFull:()=>void;index:number;total:number;navigate:(dir:number)=>void;desktop:boolean;showInfo:boolean;toggleInfo:()=>void}){
 const stage=useRef<HTMLDivElement>(null),pointers=useRef(new Map<number,Point>());
 const gesture=useRef<{start:Point;base:Transform;gap:number;mid:Point;multi:boolean}|null>(null);
 const lastTap=useRef<{time:number;point:Point}|null>(null),transform=useRef<Transform>(initial);
 const [view,setView]=useState<Transform>(initial),[decodeFailed,setDecodeFailed]=useState("");
 const ready=!!fullUrl&&decodeFailed!==fullUrl;
 function apply(z:number,x:number,y:number){
  const r=stage.current?.getBoundingClientRect(),zoom=clampZoom(z);
  const b=panBounds(r?.width||0,r?.height||0,photo.width,photo.height,zoom);
  const p=boundPan(x,y,b);transform.current={zoom,...p};setView(transform.current);
 }
 function zoomTo(z:number){if(!ready)return;const t=transform.current,zoom=clampZoom(z),scale=zoom/t.zoom;apply(zoom,t.x*scale,t.y*scale);}
 useEffect(()=>{const el=stage.current;if(!el)return;if(typeof ResizeObserver==="undefined")return;const observer=new ResizeObserver(()=>{const t=transform.current;apply(t.zoom,t.x,t.y)});observer.observe(el);return()=>observer.disconnect()},[fullScreen]);
 useEffect(()=>{const el=stage.current;if(!el)return;const wheel=(e:WheelEvent)=>{if(!ready)return;e.preventDefault();const t=transform.current,z=clampZoom(t.zoom*Math.exp(-e.deltaY*.002)),r=el.getBoundingClientRect(),scale=z/t.zoom,cx=e.clientX-r.left-r.width/2,cy=e.clientY-r.top-r.height/2;apply(z,t.x*scale+cx*(1-scale),t.y*scale+cy*(1-scale));};el.addEventListener("wheel",wheel,{passive:false});return()=>el.removeEventListener("wheel",wheel);},[ready,photo.width,photo.height]);
 function start(e:ReactPointerEvent<HTMLDivElement>){
  if(e.pointerType==="mouse"&&e.button!==0)return;
  e.currentTarget.setPointerCapture(e.pointerId);
  const p={x:e.clientX,y:e.clientY};pointers.current.set(e.pointerId,p);
  const points=[...pointers.current.values()];
  if(points.length===1)gesture.current={start:p,base:{...transform.current},gap:0,mid:p,multi:false};
  else if(points.length===2)gesture.current={start:points[0],base:{...transform.current},gap:Math.max(1,distance(points[0],points[1])),mid:midpoint(points[0],points[1]),multi:true};
 }
 function move(e:ReactPointerEvent<HTMLDivElement>){
  if(!pointers.current.has(e.pointerId)||!gesture.current)return;
  const p={x:e.clientX,y:e.clientY};pointers.current.set(e.pointerId,p);
  const points=[...pointers.current.values()],g=gesture.current;
  if(ready&&points.length===2&&g.gap>0){
   const mid=midpoint(points[0],points[1]),zoom=clampZoom(g.base.zoom*distance(points[0],points[1])/g.gap),scale=zoom/g.base.zoom;
   const r=stage.current?.getBoundingClientRect();const cx=r?r.left+r.width/2:0,cy=r?r.top+r.height/2:0;
   apply(zoom,g.base.x*scale+(mid.x-cx)-(g.mid.x-cx)*scale,g.base.y*scale+(mid.y-cy)-(g.mid.y-cy)*scale);
  }else if(points.length===1&&!g.multi&&g.base.zoom>1)apply(g.base.zoom,g.base.x+p.x-g.start.x,g.base.y+p.y-g.start.y);
 }
 function finish(e:ReactPointerEvent<HTMLDivElement>,cancel=false){
  if(!pointers.current.has(e.pointerId))return;const g=gesture.current,p={x:e.clientX,y:e.clientY};pointers.current.delete(e.pointerId);
  if(pointers.current.size){const point=[...pointers.current.values()][0];gesture.current={start:point,base:{...transform.current},gap:0,mid:point,multi:false};lastTap.current=null;return;}
  gesture.current=null;if(!g||g.multi||cancel){lastTap.current=null;return;}
  const dx=p.x-g.start.x,dy=p.y-g.start.y,dir=swipeDirection(dx,dy,g.base.zoom);
  if(dir){lastTap.current=null;navigate(dir);return;}
  if(Math.hypot(dx,dy)<8){
   const now=Date.now(),last=lastTap.current;
   if(last&&now-last.time<330&&distance(last.point,p)<28){zoomTo(transform.current.zoom>1?1:2.5);lastTap.current=null;}
   else lastTap.current={time:now,point:p};
  }else lastTap.current=null;
 }
 const unavailable=failed||Boolean(fullUrl&&decodeFailed===fullUrl);
 const imageStyle={transform:"translate("+view.x+"px,"+view.y+"px) scale("+view.zoom+")",transformOrigin:"center",width:"100%",height:"100%",objectFit:"contain" as const};
 return <>
 <div ref={stage} className="absolute inset-0 overflow-hidden bg-black" style={{touchAction:"none",cursor:view.zoom>1?"grab":"default"}} onPointerDown={start} onPointerMove={move} onPointerUp={e=>finish(e)} onPointerCancel={e=>finish(e,true)} onLostPointerCapture={e=>finish(e,true)}>
  {fullUrl&&<img draggable={false} src={fullUrl} alt={(photo.displayLabel??[photoLocationLabel(photo),PHOTO_TAG_LABEL[photo.tag]].filter(Boolean).join(" · "))} className="pointer-events-none absolute inset-0 select-none" style={{...imageStyle,opacity:ready?1:0}} onError={()=>setDecodeFailed(fullUrl)}/>}
  {!ready&&<div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center text-sm text-white" role="status">{!unavailable&&<span aria-hidden="true" className="size-7 animate-spin rounded-full border-2 border-white/30 border-t-white"/>}{unavailable?"Pilnos kokybės nuotrauka nepasiekiama":"Kraunama aukštos raiškos nuotrauka…"}</div>}
 </div>
 {!ready&&unavailable&&<Button size="sm" variant="outline" className="absolute left-1/2 top-[60%] z-10 -translate-x-1/2 bg-black text-white" onClick={()=>{setDecodeFailed("");onRetry();}}>Bandyti dar kartą</Button>}
 <div className="sa-photo-controls pointer-events-none absolute inset-0" aria-label="Nuotraukos valdymas">
  <button type="button" className="sa-photo-floating sa-photo-prev" aria-label="Ankstesnė nuotrauka" disabled={index<=0} onClick={()=>navigate(-1)}><ChevronLeft className="size-6"/></button>
  <button type="button" className="sa-photo-floating sa-photo-next" aria-label="Kita nuotrauka" disabled={index>=total-1} onClick={()=>navigate(1)}><ChevronRight className="size-6"/></button>
  <span className="sa-photo-count rounded-full bg-black/65 px-3 py-1.5 text-sm font-semibold tabular-nums"><Images className="mr-1 inline size-4" aria-hidden="true"/>{index+1} / {total}</span>
  <div className="sa-photo-toolbar">
   <button type="button" className="sa-photo-floating" aria-label="Nuotraukos informacija" aria-expanded={showInfo} onClick={toggleInfo}><Info className="size-5"/></button>
   <button type="button" className="sa-photo-floating" aria-label="Sumažinti" disabled={!ready||view.zoom<=1} onClick={()=>zoomTo(view.zoom-.25)}><Minus className="size-5"/></button>
   <button type="button" className="sa-photo-percent min-w-[48px] text-center text-xs font-semibold tabular-nums" aria-label="Atkurti (100 %)" title="Atkurti (100 %)" disabled={!ready} onClick={()=>apply(1,0,0)}>{Math.round(view.zoom*100)} %</button>
   <button type="button" className="sa-photo-floating" aria-label="Padidinti" disabled={!ready||view.zoom>=5} onClick={()=>zoomTo(view.zoom+.25)}><Plus className="size-5"/></button>
   {desktop&&<button type="button" className="sa-photo-floating" aria-label={fullScreen?"Įprasta peržiūra":"Visas ekranas"} title={fullScreen?"Įprasta peržiūra":"Visas ekranas"} onClick={toggleFull}>{fullScreen?<Minimize2 className="size-5"/>:<Maximize2 className="size-5"/>}</button>}
  </div>
  {showInfo&&<div className="sa-photo-info"><strong>Nuotrauka · {(photo.displayLabel??[photoLocationLabel(photo),PHOTO_TAG_LABEL[photo.tag]].filter(Boolean).join(" · "))}</strong><span>{fmtDateTime(photo.createdAt)} · {photoInfo(photo)}</span></div>}
 </div>
 </>;
}
