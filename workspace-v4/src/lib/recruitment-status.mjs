export function recruitmentCounts(links){const active=links.filter(l=>l.active!==false).length;return {all:links.length,active,inactive:links.length-active};}
export function recruitmentMatches(link,filter){return filter==="all"||filter==="active"&&link.active!==false||filter==="inactive"&&link.active===false;}
export function recruitmentFilterLabel(filter){return filter==="active"?"Aktyvūs skelbimai":filter==="inactive"?"Neaktyvūs skelbimai":"Visi skelbimai";}
