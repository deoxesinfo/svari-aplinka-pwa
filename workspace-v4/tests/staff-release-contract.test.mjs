import test from 'node:test';
import assert from 'node:assert/strict';
import {staffReleaseEnabled,routeAudience,activationReadiness} from '../src/lib/staff-release-contract.mjs';
const person={"id":"p1","role":"darbuotojas","status":"aktyvus"},account={"personId":"p1","role":"worker","state":"pending","confirmed":false,"awaitingPassword":true};
test("staff requires exact preview and explicit string flag",()=>assert.ok((()=>staffReleaseEnabled(true,"true")&&!staffReleaseEnabled(true,undefined)&&!staffReleaseEnabled(true,true)&&!staffReleaseEnabled(false,"true"))()));
test("administrator keeps original routes",()=>assert.ok((()=>routeAudience({role:"admin"},"/darbai")==="admin")()));
test("worker and manager never mount admin routes",()=>assert.ok((()=>["worker","manager"].every(role=>routeAudience({role,permissions:{jobs:"view"}},"/darbai")==="staff"&&routeAudience({role,permissions:{addresses:"view"}},"/adresai/a")==="staff"&&routeAudience({role},"/darbai")==="denied"))()));
test("own account route is separate",()=>assert.ok((()=>["worker","manager","admin"].every(role=>routeAudience({role},"/paskyra")==="account"))()));
test("unknown role denied",()=>assert.ok((()=>routeAudience({role:"owner"},"/darbai")==="denied")()));
test("pending linked eligible but never claims delivery",()=>assert.ok((()=>activationReadiness(account,person).eligible&&!activationReadiness(account,person).deliveryEnabled)()));
test("unlinked or role mismatch denied",()=>assert.ok((()=>!activationReadiness(account,{...person,id:"other"}).eligible&&!activationReadiness(account,{...person,role:"vadybininkas"}).eligible)()));
test("former worker and candidate denied",()=>assert.ok((()=>!activationReadiness(account,{...person,status:"nebedirba"}).eligible&&!activationReadiness(account,{...person,status:"kandidatas"}).eligible)()));
test("activated suspended or removed account denied",()=>assert.ok((()=>["active","suspended","deleted"].every(state=>!activationReadiness({...account,state},person).eligible))()));
test("admin invitation denied",()=>assert.ok((()=>!activationReadiness({...account,role:"admin"},person).eligible)()));
test("confirmed or no password pending denied",()=>assert.ok((()=>!activationReadiness({...account,confirmed:true},person).eligible&&!activationReadiness({...account,awaitingPassword:false},person).eligible)()));

test("shared settings, changes and history routes respect the same explicit levels",()=>{for(const role of ["worker","manager"])for(const [path,key] of [["/nustatymai","settings"],["/pakeitimai","changes"],["/istorija","history"]]){assert.equal(routeAudience({role,permissions:{[key]:"none"}},path),"denied");for(const level of ["view","edit"])assert.equal(routeAudience({role,permissions:{[key]:level}},path),"shared");}for(const path of ["/paskyru-valdymas","/nustatymai/gpt","/siuksliadeze"])assert.equal(routeAudience({role:"manager",permissions:{settings:"edit",storage:"edit"}},path),"denied");});

test("analytics and storage explicit grant opens shared read-only view, no default grant",()=>{for(const role of ["worker","manager"])for(const [path,key] of [["/analitika","analytics"],["/saugykla","storage"]]){assert.equal(routeAudience({role,permissions:{[key]:"view"}},path),"shared");assert.equal(routeAudience({role,permissions:{[key]:"edit"}},path),"shared");assert.equal(routeAudience({role,permissions:{[key]:"none"}},path),"denied");}});
