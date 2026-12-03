// Informational only: SSL and Pages-managed Browser Integrity Check were verified
// at release review. No WAF enforcement claim or runtime network dependency.
export function SecurityBadges(){
 if(location.protocol!=="https:"||!(location.hostname==="svari-aplinka-pwa.pages.dev"||location.hostname.endsWith(".svari-aplinka-pwa.pages.dev")))return null;
 return <footer aria-label="Saugumo informacija" className="sa-security-badges mx-auto mt-8 grid w-full max-w-[720px] grid-cols-1 gap-4 rounded-[14px] border border-[oklch(0.47_0.02_260)] bg-[oklch(0.27_0.014_260)] p-4 text-[oklch(0.98_0_0)] min-[540px]:grid-cols-2 sm:p-5">
  <div className="flex min-w-0 items-center gap-3">
   <svg aria-hidden="true" focusable="false" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" className="size-9 shrink-0 text-[oklch(0.72_0.19_150)]"><rect x="9" y="21" width="30" height="22" rx="5"/><path d="M15 21v-7a9 9 0 0 1 18 0v7M24 30v5"/></svg>
   <div className="min-w-0 leading-snug"><p className="break-words text-sm font-semibold">SSL Secured</p><p className="mt-0.5 text-xs text-[oklch(0.78_0.012_260)]">Šifruotas ryšys</p></div>
  </div>
  <div className="flex min-w-0 items-center gap-3">
   <svg aria-hidden="true" focusable="false" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" className="size-9 shrink-0 text-[oklch(0.8_0.17_76)]"><path d="M24 4 41 11v13c0 10-7 17-17 21C14 41 7 34 7 24V11Z"/><path d="m16 24 6 6 11-12"/></svg>
   <div className="min-w-0 leading-snug"><p className="break-words text-sm font-semibold">Cloudflare Protected</p><p className="mt-0.5 text-xs text-[oklch(0.78_0.012_260)]">Svetainės apsauga</p></div>
  </div>
 </footer>;
}
