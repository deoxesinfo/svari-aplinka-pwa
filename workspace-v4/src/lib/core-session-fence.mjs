export function coreSessionHeader(session){return encodeURIComponent(JSON.stringify([session.organization.id,session.user.id]));}
export function matchesCoreSession(request,principal){
 const supplied=request.headers.get("x-sa-core-session");
 return supplied===null||typeof principal?.organization?.id==="string"&&typeof principal?.user?.id==="string"&&supplied===coreSessionHeader(principal);
}
