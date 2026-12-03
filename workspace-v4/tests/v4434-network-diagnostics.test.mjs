import test from "node:test";
import assert from "node:assert/strict";
import {blockedRedirect,networkFailure} from "../server/push-network.mjs";
import {safeDiagnosticCode,formatPushDiagnostic} from "../src/lib/push-diagnostics.mjs";
test("all redirect responses fail closed including opaque and already redirected",()=>{
 for(const status of [300,301,302,303,304,307,308,399])assert.equal(blockedRedirect({status}),true);
 assert.equal(blockedRedirect({status:200,redirected:true}),true);
 assert.equal(blockedRedirect({status:0,type:"opaqueredirect"}),true);
 for(const status of [200,201,202,400,403,410,503])assert.equal(blockedRedirect({status}),false);
});
test("known network causes map to finite codes; unknown type errors remain unknown",()=>{
 assert.equal(networkFailure(new TypeError("DNS lookup failed: private URL")),"PUSH_NETWORK_DNS");
 assert.equal(networkFailure(new TypeError("TLS handshake failed: private URL")),"PUSH_NETWORK_TLS");
 assert.equal(networkFailure({cause:{code:"ECONNRESET"}}),"PUSH_NETWORK_CONNECTION");
 assert.equal(networkFailure(new TypeError("unknown private URL")),"PUSH_NETWORK_TYPE_ERROR");
 assert.equal(networkFailure(new Error("private secret")),"PUSH_NETWORK_FAILED");
 assert.equal(networkFailure(new Error("secret"),true),"PUSH_TIMEOUT");
});
test("copyable diagnostics never expose arbitrary provider reason or exception",()=>{
 for(const value of ["private secret","PUSH_HTTP_403_Secret","__proto__","constructor",null])assert.equal(safeDiagnosticCode(value),"PUSH_TEST_UNCONFIRMED");
 assert.equal(safeDiagnosticCode("PUSH_HTTP_403_BadJwtToken"),"PUSH_HTTP_403_BadJwtToken");
 assert.match(formatPushDiagnostic("PUSH_NETWORK_DNS"),/PUSH_NETWORK_DNS/);
 assert.match(formatPushDiagnostic("PUSH_HTTP_410",true),/Prenumerata nebegalioja/);
 assert.doesNotMatch(formatPushDiagnostic("private secret"),/private secret/);
});
