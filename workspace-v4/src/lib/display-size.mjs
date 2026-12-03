export const TEXT_SIZES=Object.freeze([90,100,110,120,130,140,150]);
export const validTextSize=v=>TEXT_SIZES.includes(Number(v))?Number(v):100;
const key=user=>"sa-text-size-v1:"+user;
export function readTextSize(user,storage){try{return validTextSize(storage.getItem(key(user)));}catch{return 100;}}
export function saveTextSize(user,size,storage,root){const n=validTextSize(size);root.dataset.saTextSize=String(n);try{storage.setItem(key(user),String(n));}catch{/* memory-only fallback */}return n;}
