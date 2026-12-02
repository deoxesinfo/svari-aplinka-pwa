import test from 'node:test';
import assert from 'node:assert/strict';
import {addressPayload,jobPayload} from '../src/lib/core-form-payload.mjs';
test("address excludes immutable metadata",()=>assert.ok((()=>JSON.stringify(addressPayload({id:"a",createdAt:"old",updatedAt:"rev",archivedAt:"old",street:"Test",accessCode:"0012"}))==='{"street":"Test","accessCode":"0012"}')()));
test("job payload excludes server history and GPS proof",()=>assert.ok((()=>JSON.stringify(jobPayload({id:"j",history:[],gpsVerification:{passed:true},assignedPersonId:"p",gpsRequired:true}))==='{"assignedPersonId":"p","gpsRequired":true}')()));
test("unassigned worker persists empty display name",()=>assert.ok((()=>jobPayload({worker:"",assignedPersonId:undefined}).worker===""&&!Object.hasOwn(jobPayload({assignedPersonId:undefined}),"assignedPersonId"))()));
test("GPS address fields preserved",()=>assert.ok((()=>addressPayload({latitude:54.9,longitude:23.9,gpsLocationConfirmed:true,gpsReference:"test",gpsProtectionEnabled:true}).gpsReference==="test")()));
