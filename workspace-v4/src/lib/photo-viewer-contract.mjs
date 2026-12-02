export const clampZoom=z=>Number.isFinite(z)?Math.min(5,Math.max(1,z)):1;
export function panBounds(width,height,photoWidth,photoHeight,zoom){
 if(![width,height,photoWidth,photoHeight].every(n=>Number.isFinite(n)&&n>0))return {x:0,y:0};
 const fit=Math.min(width/photoWidth,height/photoHeight),z=clampZoom(zoom);
 return {x:Math.max(0,(photoWidth*fit*z-width)/2),y:Math.max(0,(photoHeight*fit*z-height)/2)};
}
export function boundPan(x,y,bounds){return {x:Math.max(-bounds.x,Math.min(bounds.x,x)),y:Math.max(-bounds.y,Math.min(bounds.y,y))};}
export function swipeDirection(dx,dy,zoom){return zoom===1&&Math.abs(dx)>=55&&Math.abs(dx)>Math.abs(dy)*1.5?(dx<0?1:-1):0;}
export function photoInfo(photo){return (photo.mimeType==="image/webp"?"WebP":"JPEG")+" · "+(photo.byteSize/1000).toLocaleString("lt-LT",{minimumFractionDigits:1,maximumFractionDigits:1})+" KB · "+photo.width+" × "+photo.height+" px";}
