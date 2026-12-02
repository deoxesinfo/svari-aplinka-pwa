import {LoaderCircle} from "lucide-react";
export function LoadingIndicator({compact=false}:{compact?:boolean}){
 return <div role="status" aria-label="Kraunama" className={compact?"grid min-h-20 place-items-center":"grid min-h-[45dvh] place-items-center"}><LoaderCircle aria-hidden="true" className="size-8 text-primary motion-safe:animate-spin"/></div>;
}
