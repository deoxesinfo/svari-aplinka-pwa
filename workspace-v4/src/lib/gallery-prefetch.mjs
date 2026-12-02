// Keep at most three verified full-resolution objects in the active gallery.
export function fullPhotoCacheKey(p){return JSON.stringify([p.id,p.jobId,p.addressId,p.trashedAt??null,p.mimeType,p.byteSize]);}
export function galleryPrefetchWindow(photos,selected,visibleIds=[]){
 const eligible=photos.filter(p=>!p.purgePending);
 const i=eligible.findIndex(p=>p.id===selected?.id);
 if(i>=0)return [eligible[i],eligible[i+1],eligible[i-1]].filter(Boolean);
 const ids=new Set(visibleIds),first=eligible.findIndex(p=>ids.has(p.id));
 if(first<0)return eligible.slice(0,3);
 const onscreen=eligible.filter(p=>ids.has(p.id));
 return [...new Set([...onscreen,...eligible.slice(first,first+3),eligible[first-1]].filter(Boolean))].slice(0,3);
}
