// Keep at most three verified full-resolution objects in the active gallery.
export function fullPhotoCacheKey(p){return JSON.stringify([p.id,p.jobId,p.addressId,p.trashedAt??null,p.mimeType,p.byteSize]);}
export function galleryPrefetchWindow(photos,selected){
 const eligible=photos.filter(p=>!p.purgePending);
 const i=eligible.findIndex(p=>p.id===selected?.id);
 return i<0?eligible.slice(0,3):[eligible[i],eligible[i+1],eligible[i-1]].filter(Boolean);
}
