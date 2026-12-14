// Shared page loading state; compact mode stays local to embedded panels.
export function LoadingIndicator({compact=false}:{compact?:boolean}){
 return <div role="status" aria-live="polite" aria-label="Kraunama" className={compact?"grid min-h-28 place-items-center py-4":"sa-page-loading"}><div className="flex flex-col items-center justify-center gap-3 text-center"><span aria-hidden="true" className={(compact?"size-7 border-[3px]":"size-10 border-4")+" rounded-full border-primary/20 border-t-primary motion-safe:animate-spin"}/></div></div>;
}
