import {useEffect,useRef,type ReactNode} from "react";
import {watchVisibleRead} from "@/lib/visible-message-read.mjs";
export function VisibleMessageRead({enabled,identity,onRead,children}:{enabled:boolean;identity:string;onRead:()=>Promise<boolean|void>;children:ReactNode}){
 const ref=useRef<HTMLDivElement>(null),current=useRef(onRead);
 current.current=onRead;
 useEffect(()=>{const el=ref.current;if(!enabled||!el)return;return watchVisibleRead(el,()=>current.current());},[enabled,identity]);
 return <div ref={ref} className="min-w-0">{children}</div>;
}
