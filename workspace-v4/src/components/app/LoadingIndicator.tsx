import {LoaderCircle} from "lucide-react";
export function LoadingIndicator({compact=false}:{compact?:boolean}){
 return <div role="status" aria-label="Kraunama" className={compact?"grid min-h-20 place-items-center":"grid min-h-[calc(100dvh-14rem)] place-items-center lg:min-h-[calc(100dvh-9rem)]"}><LoaderCircle aria-hidden="true" className="size-8 text-primary motion-safe:animate-spin"/></div>;
}
