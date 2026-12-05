export type QuickKind="yes_no"|"done"|"attendance";
export const QUICK_KINDS:readonly QuickKind[];
export function isQuickKind(kind:unknown):kind is QuickKind;
export function answerLabels(kind:unknown):readonly [string,string]|null;
export function answerLabel(kind:unknown,value:unknown):string|null;
export function answerCounts(receipts:readonly {response:unknown}[]):{yes:number;no:number;pending:number;total:number};
