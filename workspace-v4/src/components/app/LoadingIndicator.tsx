// Shared page loading state; compact mode stays local to embedded panels.
export function LoadingIndicator({compact=false}:{compact?:boolean}){
 return <div role="status" aria-live="polite" className={compact?"grid min-h-28 place-items-center py-4":"sa-page-loading"}><div className="flex flex-col items-center justify-center gap-3 text-center"><span aria-hidden="true" className="size-12 rounded-full border-[5px] border-primary/20 border-t-primary motion-safe:animate-spin"/><span className="text-sm font-medium text-foreground">Kraunama...</span></div></div>;
}
