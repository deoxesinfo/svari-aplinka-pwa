import {useEffect,useRef,useState,type PointerEvent as ReactPointerEvent} from "react";
import {ChevronLeft,ChevronRight,Minus,Plus,Maximize2,Minimize2,RotateCcw} from "lucide-react";
import {Dialog,DialogContent,DialogTitle,DialogDescription} from "@/components/ui/dialog";
import {Button} from "@/components/ui/button";
import {photoReadPath} from "@/lib/media-client-contract.mjs";
import {PHOTO_TAG_LABEL} from "@/lib/types";
import {fmtDateTime} from "@/lib/dates";
import {clampZoom,panBounds,boundPan,swipeDirection,photoInfo} from "@/lib/photo-viewer-contract.mjs";

export type ViewerPhoto={id:string;jobId:string;addressId:string;tag:keyof typeof PHOTO_TAG_LABEL;createdAt:string;trashedAt:string|null;byteSize:number;thumbByteSize:number;width:number;height:number;mimeType:string;thumbMimeType:string;purgePending?:boolean};
type Point={x:number;y:number};
type Transform={zoom:number;x:number;y:number};
const initial={zoom:1,x:0,y:0};
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const midpoint=(a:Point,b:Point)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});

// Only short-lived, session-scoped object URLs for the selected image and its neighbors.
export function PhotoViewer({photos,selected,onSelect,onClose,thumbnail}:{photos:ViewerPhoto[];selected:ViewerPhoto;onSelect:(p:ViewerPhoto)=>void;onClose:()=>void;thumbnail:(id:string)=>string|undefined}){
 const index=photos.findIndex(p=>p.id===selected.id);
 const [fullScreen,setFullScreen]=useState(false),[,setRevision]=useState(0),[failure,setFailure]=useState("");
 const cache=useRef(new Map<string,string>());
 useEffect(()=>()=>{for(const url of cache.current.values())URL.revokeObjectURL(url);cache.current.clear()},[]);
 const currentId=selected.id,previous=photos[index-1],next=photos[index+1];
 useEffect(()=>{
  const controller=new AbortController(),wanted=[selected,previous,next].filter(Boolean) as ViewerPhoto[];
  const wantedIds=new Set(wanted.map(p=>p.id));
  for(const [id,url] of cache.current){if(!wantedIds.has(id)){URL.revokeObjectURL(url);cache.current.delete(id);}}
  setFailure("");setRevision(n=>n+1);
  async function load(p:ViewerPhoto){
   if(cache.current.has(p.id))return;
   const response=await fetch(photoReadPath(p.jobId,p.addressId,p.id,"full"),{credentials:"same-origin",cache:"no-store",redirect:"error",referrerPolicy:"no-referrer",signal:controller.signal});
   if(!response.ok)throw Error("PHOTO_READ_FAILED");
   const blob=await response.blob();
   if(blob.type!==p.mimeType||blob.size!==p.byteSize)throw Error("PHOTO_READ_INVALID");
   if(controller.signal.aborted)return;
   const url=URL.createObjectURL(blob);cache.current.set(p.id,url);setRevision(n=>n+1);
  }
  void (async()=>{try{await load(selected);}catch{if(!controller.signal.aborted)setFailure(selected.id);}
   if(!controller.signal.aborted)await Promise.all(wanted.slice(1).map(p=>load(p).catch(()=>{})));
  })();
  return()=>controller.abort();
 },[currentId,previous?.id,next?.id]);
 const fullUrl=cache.current.get(currentId);
 const thumb=thumbnail(currentId);
 const navigate=(dir:number)=>{const p=photos[index+dir];if(p)onSelect(p)};
 return <Dialog open onOpenChange={v=>{if(!v)onClose()}}>
  <DialogContent className="flex flex-col gap-3 overflow-hidden rounded-xl p-3 sm:p-5" style={{width:fullScreen?"100vw":"96vw",maxWidth:fullScreen?"none":"980px",height:fullScreen?"100dvh":undefined,maxHeight:fullScreen?"100dvh":"95dvh",borderRadius:fullScreen?0:undefined}} onKeyDown={e=>{if((e.target as HTMLElement).tagName==="INPUT")return;if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();navigate(e.key==="ArrowLeft"?-1:1);}}}>
   <div className="space-y-1 pr-9"><DialogTitle>Nuotrauka · {PHOTO_TAG_LABEL[selected.tag]}</DialogTitle><DialogDescription>{fmtDateTime(selected.createdAt)} · {photoInfo(selected)}</DialogDescription></div>
   <PhotoStage key={currentId} photo={selected} fullUrl={fullUrl} thumb={thumb} failed={failure===currentId} fullScreen={fullScreen} toggleFull={()=>setFullScreen(v=>!v)} index={index} total={photos.length} navigate={navigate}/>
  </DialogContent>
 </Dialog>;
}
function PhotoStage({photo,fullUrl,thumb,failed,fullScreen,toggleFull,index,total,navigate}:{photo:ViewerPhoto;fullUrl?:string;thumb?:string;failed:boolean;fullScreen:boolean;toggleFull:()=>void;index:number;total:number;navigate:(dir:number)=>void}){
 const stage=useRef<HTMLDivElement>(null),pointers=useRef(new Map<number,Point>());
 const gesture=useRef<{start:Point;base:Transform;gap:number;mid:Point;multi:boolean}|null>(null);
 const lastTap=useRef<{time:number;point:Point}|null>(null),transform=useRef<Transform>(initial);
 const [view,setView]=useState<Transform>(initial),[loadedUrl,setLoadedUrl]=useState(""),[decodeFailed,setDecodeFailed]=useState("");
 const ready=!!fullUrl&&loadedUrl===fullUrl;
 function apply(z:number,x:number,y:number){
  const r=stage.current?.getBoundingClientRect(),zoom=clampZoom(z);
  const b=panBounds(r?.width||0,r?.height||0,photo.width,photo.height,zoom);
  const p=boundPan(x,y,b);transform.current={zoom,...p};setView(transform.current);
 }
 function zoomTo(z:number){const t=transform.current,zoom=clampZoom(z),scale=zoom/t.zoom;apply(zoom,t.x*scale,t.y*scale);}
 useEffect(()=>{const el=stage.current;if(!el)return;if(typeof ResizeObserver==="undefined")return;const observer=new ResizeObserver(()=>{const t=transform.current;apply(t.zoom,t.x,t.y)});observer.observe(el);return()=>observer.disconnect()},[]);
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
  if(points.length===2&&g.gap>0){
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
 const source=thumb||photoReadPath(photo.jobId,photo.addressId,photo.id,"thumb");
 const imageStyle={transform:"translate("+view.x+"px,"+view.y+"px) scale("+view.zoom+")",transformOrigin:"center",width:"100%",height:"100%",objectFit:"contain" as const};
 return <>
 <div ref={stage} className="relative min-h-0 overflow-hidden rounded-xl bg-black/90" style={{height:fullScreen?undefined:"min(56dvh,620px)",flex:fullScreen?"1 1 0%":undefined,touchAction:"none",cursor:view.zoom>1?"grab":"default"}} onPointerDown={start} onPointerMove={move} onPointerUp={e=>finish(e)} onPointerCancel={e=>finish(e,true)} onLostPointerCapture={e=>finish(e,true)}>
  <img draggable={false} src={source} alt={PHOTO_TAG_LABEL[photo.tag]} className="pointer-events-none absolute inset-0 select-none" style={{...imageStyle,opacity:ready?0:1}} referrerPolicy="no-referrer"/>
  {fullUrl&&<img draggable={false} src={fullUrl} alt={PHOTO_TAG_LABEL[photo.tag]} className="pointer-events-none absolute inset-0 select-none" style={{...imageStyle,opacity:ready?1:0}} onLoad={()=>setLoadedUrl(fullUrl)} onError={()=>setDecodeFailed(fullUrl)}/>}
  {!ready&&<span className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-black/70 px-3 py-1 text-xs text-white" role="status">{failed||!!fullUrl&&decodeFailed===fullUrl?"Pilnos kokybės nuotrauka nepasiekiama":"Kraunama nuotrauka…"}</span>}
 </div>
 <div className="flex items-center justify-between gap-2">
  <Button size="sm" variant="outline" aria-label="Ankstesnė nuotrauka" disabled={index<=0} onClick={()=>navigate(-1)}><ChevronLeft/></Button>
  <span className="text-sm text-muted-foreground tabular-nums">{index+1} / {total}</span>
  <Button size="sm" variant="outline" aria-label="Kita nuotrauka" disabled={index>=total-1} onClick={()=>navigate(1)}><ChevronRight/></Button>
 </div>
 <div className="space-y-2 border-t pt-2">
  <div className="flex items-center gap-2"><Button size="sm" variant="outline" aria-label="Sumažinti" disabled={view.zoom<=1} onClick={()=>zoomTo(view.zoom-.25)}><Minus/></Button><input aria-label="Nuotraukos didinimas" type="range" min={100} max={500} step={25} value={Math.round(view.zoom*100)} onChange={e=>zoomTo(Number(e.target.value)/100)} className="min-w-0 flex-1 accent-primary"/><Button size="sm" variant="outline" aria-label="Padidinti" disabled={view.zoom>=5} onClick={()=>zoomTo(view.zoom+.25)}><Plus/></Button><span className="min-w-[48px] text-right text-sm font-semibold tabular-nums">{Math.round(view.zoom*100)}%</span></div>
  <div className="flex justify-between gap-2"><Button variant="ghost" size="sm" onClick={()=>apply(1,0,0)}><RotateCcw/> 100 %</Button><Button size="sm" variant="ghost" onClick={toggleFull}>{fullScreen?<Minimize2/>:<Maximize2/>}{fullScreen?"Įprasta peržiūra":"Visas ekranas"}</Button></div>
 </div>
 </>;
}
