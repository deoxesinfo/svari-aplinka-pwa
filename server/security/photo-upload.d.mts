import type {StageBucket} from './r2-stage.mjs';
import type {PreparedD1} from '../sa-v3-access.ts';
import type {evaluateGpsReading} from './gps-policy.ts';
export function uploadTestPhoto(options:{request:Request;db:{prepare(sql:string):PreparedD1;batch(statements:PreparedD1[]):Promise<{success:boolean;meta?:{changes?:number}}[]>};bucket:StageBucket;enabled:string;org:string;sessionHash:string;evaluateGps:typeof evaluateGpsReading}):Promise<{status:number;body:Record<string,unknown>}>;
