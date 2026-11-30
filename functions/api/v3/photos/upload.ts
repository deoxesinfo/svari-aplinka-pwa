import {uploadOwnTestPhoto,type PhotoContext} from '../../../../server/sa-v3-photo-upload.ts';
import {json} from '../../../../server/sa-v3-access.ts';
/** TEST-only. Never enable without reviewed assignment and upload-intent schemas. */
export const onRequest=(ctx:PhotoContext):Promise<Response>=>ctx.request.method==='POST'
 ?uploadOwnTestPhoto(ctx):Promise.resolve(json(405,{ok:false,code:'METHOD_NOT_ALLOWED'}));
