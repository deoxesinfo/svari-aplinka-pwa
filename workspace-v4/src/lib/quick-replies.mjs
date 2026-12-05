// Explicit semantic mode; old response values remain the stored binary polarity.
export const QUICK_KINDS=Object.freeze(["yes_no","done","attendance"]);
export const isQuickKind=kind=>QUICK_KINDS.includes(kind);
const labels=Object.freeze({response:["Sutinku","Nesutinku"],yes_no:["Taip","Ne"],done:["Atlikta","Neatlikta"],attendance:["Dalyvausiu","Nedalyvausiu"]});
export function answerLabels(kind){return Object.hasOwn(labels,kind)?labels[kind]:null;}
export function answerLabel(kind,value){const choices=answerLabels(kind);return choices&&value==="sutinku"?choices[0]:choices&&value==="nesutinku"?choices[1]:null;}
export function answerCounts(receipts){let yes=0,no=0,pending=0;for(const r of receipts){if(r.response==="sutinku")yes++;else if(r.response==="nesutinku")no++;else pending++;}return {yes,no,pending,total:yes+no+pending};}
