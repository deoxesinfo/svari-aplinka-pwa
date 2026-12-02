// UI-only helpers: these never grant access or persist private records.
export const CORE_FRESH_MS=15000;
export const previewIndicator=host=>host==="feat-sa-v4-photo-ui.svari-aplinka-pwa.pages.dev";
export const shouldRefreshCore=(loadedAt,now,busy,hasData)=>hasData===true&&busy===false&&Number.isFinite(loadedAt)&&now-loadedAt>=CORE_FRESH_MS;
export const toastKey=(kind,message)=>"sa:"+kind+":"+message;
export const toastStillCurrent=(mounted,original,current)=>mounted===true&&original===current;
