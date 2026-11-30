export type Service="laiptine"|"teritorija";
export type ScheduleRule={active:boolean;recurrence:"once"|"weekly";start_date:string;single_date:string|null;service_types:Service[];stair_days:number[];yard_days:number[]};
export function isDate(s:unknown):s is string;
export function planOccurrences(rule:ScheduleRule,today:string,horizon?:number):{date:string;service:Service}[];
