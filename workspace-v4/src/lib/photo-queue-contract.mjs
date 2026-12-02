// A single serial worker; failed entries do not stop the next waiting entry.
export function nextWaiting(entries){return entries.find(p=>p.phase==="queued");}
export function photoSlots(remaining,entries){return Math.max(0,remaining-entries.length);}
