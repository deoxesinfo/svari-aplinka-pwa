import { describe, it, expect } from "vitest";
import { canPerform, requirePermission, ForbiddenError, type VerifiedPrincipal, type ApiModule } from "../../server/security/authorization";
const organizationId="11111111-2222-4333-8444-555555555555";
const otherOrg="11111111-2222-4333-8444-666666666666";
const adminId="11111111-2222-4333-8444-777777777777";
const otherId="11111111-2222-4333-8444-888888888888";
// Deliberately allow invalid runtime claims as part of negative security tests.
const verified=(overrides:Record<string,unknown>={}):VerifiedPrincipal=>({
  userId:adminId,organizationId,role:"worker",membershipActive:true,
  userSuspended:false,sessionRevoked:false,
  permissions:{jobs:"none",photos:"none",messages:"none"},
  ...overrides
} as VerifiedPrincipal);
describe("SA V3.0 server-only ACL",()=>{
 it("denies missing session and wrong organization",()=>{
   expect(canPerform(null,organizationId,"jobs","read")).toBe(false);
   expect(canPerform(verified(),otherOrg,"jobs","read")).toBe(false);
   expect(canPerform(verified({organizationId:otherOrg}),organizationId,"jobs","read")).toBe(false);
 });
 it("denies suspended, inactive, revoked and invalid role",()=>{
   expect(canPerform(verified({membershipActive:false}),organizationId,"jobs","read")).toBe(false);
   expect(canPerform(verified({userSuspended:true}),organizationId,"jobs","read")).toBe(false);
   expect(canPerform(verified({sessionRevoked:true}),organizationId,"jobs","read")).toBe(false);
   expect(canPerform(verified({role:"root"}),organizationId,"jobs","read")).toBe(false);
 });
 it("defaults to NONE; view access cannot modify records",()=>{
   expect(canPerform(verified(),organizationId,"jobs","read")).toBe(false);
   const p=verified({permissions:{jobs:"view"}});
   expect(canPerform(p,organizationId,"jobs","read")).toBe(true);
   expect(canPerform(p,organizationId,"jobs","write")).toBe(false);
   expect(canPerform(verified({permissions:{jobs:"edit"}}),organizationId,"jobs","write")).toBe(true);
 });
 it("does not grant access for unknown modules or invalid permissions",()=>{
   expect(canPerform(verified({permissions:{jobs:"superuser"}}),organizationId,"jobs","read")).toBe(false);
   expect(canPerform(verified({permissions:{all:"edit"}}),organizationId,"photos","write")).toBe(false);
   expect(canPerform(verified(),organizationId,"billing" as ApiModule,"read")).toBe(false);
 });
 it("admin can access modules only with valid membership and session",()=>{
   expect(canPerform(verified({role:"admin"}),organizationId,"photos","write")).toBe(true);
   expect(canPerform(verified({role:"admin",sessionRevoked:true}),organizationId,"photos","write")).toBe(false);
 });
 it("account management requires explicit actor/target scope",()=>{
   expect(canPerform(verified(),organizationId,"account","write",adminId)).toBe(true);
   expect(canPerform(verified(),organizationId,"account","write",otherId)).toBe(false);
   expect(canPerform(verified(),organizationId,"account","read")).toBe(false);
   expect(canPerform(verified({role:"admin"}),organizationId,"account","write",otherId)).toBe(true);
 });
 it("requirePermission raises consistent 403",()=>{
   expect(()=>requirePermission(verified(),organizationId,"jobs","write")).toThrow(ForbiddenError);
   expect(()=>requirePermission(verified({permissions:{jobs:"edit"}}),organizationId,"jobs","write")).not.toThrow();
 });
});
