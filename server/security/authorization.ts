/**
 * ŠA V3.0 fail-closed authorization policy.
 * IMPORTANT: these functions accept a SERVER-VERIFIED principal ONLY.
 * A Pages Function MUST authenticate an opaque, revocable session in D1,
 * load current membership/permissions server-side and verify CSRF/origin
 * before calling this policy. Never use client-provided role or permissions.
 */
export const SA_API_MODULES = [
  "overview","calendar","jobs","addresses","people","messages","analytics",
  "photos","storage","inspections","changes","history","account","settings"
] as const;
export type ApiModule = typeof SA_API_MODULES[number];
export type AccessLevel = "none"|"view"|"edit";
export type ApiAction = "read"|"write";
export type ApiRole = "admin"|"manager"|"worker";
export interface VerifiedPrincipal {
  readonly userId: string;
  readonly organizationId: string;
  readonly role: ApiRole;
  readonly membershipActive: boolean;
  readonly userSuspended: boolean;
  readonly sessionRevoked: boolean;
  readonly permissions: Readonly<Record<string, AccessLevel>>;
}
const VALID_ROLES: readonly string[]=["admin","manager","worker"];
const VALID_MODULES: readonly string[]=SA_API_MODULES;
const VALID_ACTIONS: readonly string[]=["read","write"];
const VALID_ACCESSES: readonly string[]=["none","view","edit"];
const validId=(id:unknown):id is string=>typeof id==="string"&&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
/**
 * No raw SQL or DB access belongs in this policy. Authorization must be
 * performed at every API route after D1 session/membership verification.
 */
export function canPerform(
  principal:VerifiedPrincipal|null|undefined,
  organizationId:string,
  module:ApiModule,
  action:ApiAction,
  subjectUserId?:string
):boolean {
  if(!principal||!validId(organizationId)||!validId(principal.userId)||
    !validId(principal.organizationId)||principal.organizationId!==organizationId||
    principal.membershipActive!==true||principal.userSuspended!==false||
    principal.sessionRevoked!==false||
    !VALID_ROLES.includes(principal.role)||!VALID_MODULES.includes(module)||
    !VALID_ACTIONS.includes(action))return false;
  // Self-account operations are scoped explicitly to the actor's own user id.
  // Account administration for others requires admin membership.
  if(module==="account"){
    if(!validId(subjectUserId))return false;
    return principal.role==="admin"||subjectUserId===principal.userId;
  }
  if(principal.role==="admin")return true;
  const level=principal.permissions?.[module]??"none";
  if(!VALID_ACCESSES.includes(level))return false;
  return action==="read" ? level==="view"||level==="edit" : level==="edit";
}
export class ForbiddenError extends Error {
  readonly code="FORBIDDEN";
  readonly status=403;
  constructor(){super("Veiksmas neleidžiamas");}
}
export function requirePermission(
  principal:VerifiedPrincipal|null|undefined,
  organizationId:string,
  module:ApiModule,
  action:ApiAction,
  subjectUserId?:string
):void {
  if(!canPerform(principal,organizationId,module,action,subjectUserId))
    throw new ForbiddenError();
}
