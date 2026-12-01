// Fixed diagnostic codes only; never return environment values or raw exceptions.
export const adminNameValid=v=>typeof v==='string'&&/^[^\s@\x00-\x1f\x7f]{3,128}$/u.test(v)&&!/[\uD800-\uDFFF]/u.test(v);
export const adminPasswordValid=v=>typeof v==='string'&&v.length>0&&new TextEncoder().encode(v).length<=1024&&!/[\uD800-\uDFFF]/u.test(v);
export function adminConfigIssue(e){
 if(e.SA_V4_AUTH_ENABLED!=='true')return 'AUTH_DISABLED';
 if(!e.SA_DB)return 'ADMIN_DB_MISSING';
 if(!adminNameValid(e.ADMIN_USERNAME))return 'ADMIN_USERNAME_INVALID';
 if(!adminPasswordValid(e.ADMIN_PASSWORD)||Array.from(e.ADMIN_PASSWORD).length<15)return 'ADMIN_PASSWORD_INVALID';
 if(typeof e.SA_LOGIN_RATE_SECRET!=='string'||!/^[a-f0-9]{64}$/.test(e.SA_LOGIN_RATE_SECRET))return 'ADMIN_RATE_SECRET_INVALID';
 return null;
}
