// Layout only. CSS pixels in the layout viewport, including the visual viewport on mobile.
export function dropdownPosition(rect,viewport){
 const margin=8,gap=4,max=Math.min(260,viewport.height*0.35);
 const bottom=viewport.top+viewport.height-margin;
 const below=Math.max(0,bottom-rect.bottom-gap),aboveSpace=Math.max(0,rect.top-viewport.top-margin-gap);
 const above=below<Math.min(132,max)&&aboveSpace>below;
 const width=Math.max(0,Math.min(rect.width,viewport.width-2*margin));
 const left=Math.max(viewport.left+margin,Math.min(rect.left,viewport.left+viewport.width-margin-width));
 return {left,width,top:above?rect.top-gap:rect.bottom+gap,maxHeight:Math.min(max,above?aboveSpace:below),above};
}
