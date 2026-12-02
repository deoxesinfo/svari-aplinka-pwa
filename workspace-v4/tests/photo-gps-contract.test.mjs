import test from 'node:test';
import {checkPosition,completionEvidence} from '../server/photo-gps-contract.mjs';
const a={"id":"a","street":"Testo g. 1","city":"Kaunas","status":"aktyvus","latitude":54.9,"longitude":23.9,"gpsLocationConfirmed":true,"gpsReference":"testo g. 1|kaunas","gpsProtectionEnabled":true,"updatedAt":"a-rev"},j={"id":"j","addressId":"a","gpsRequired":true,"gpsRadiusMeters":30,"status":"laukia","updatedAt":"j-rev"},fix={"latitude":54.9,"longitude":23.9,"accuracy":10},now="2026-12-02T10:00:00Z",actor={"role":"worker","userId":"u"},photo={"jobId":"j","addressId":"a","uploadedBy":"u","state":"committed","proofMode":"gps_live","addressRevision":"a-rev","jobRevision":"j-rev"};
const check=(address=a,job=j,role="worker",position=fix,reason=undefined,action="upload")=>checkPosition(address,job,role,position,reason,now,action),complete=(photos=[photo],position=fix,address=a,job=j)=>completionEvidence({actor,job,address,position,photos,now});
function expect(v){if(!v)throw Error("assertion failed");}
function fails(fn,code){let e;try{fn()}catch(err){e=err}expect(e?.message===code);}
test("fresh fix at object accepted",()=>expect(check().mode==="gps_live"&&check().distanceMeters===0));
test("outside radius denied",()=>fails(()=>check(a,j,"worker",{...fix,latitude:54.901}),"GPS_OUTSIDE_RADIUS"));
test("accuracy not rounded down",()=>fails(()=>check(a,j,"worker",{...fix,accuracy:50.01}),"GPS_ACCURACY_LOW"));
test("legacy radius cannot widen fixed 50m accuracy cap",()=>fails(()=>check(a,{...j,gpsRadiusMeters:100},"worker",{...fix,accuracy:51}),"GPS_ACCURACY_LOW"));
test("nonfinite coordinate rejected",()=>fails(()=>check(a,j,"worker",{...fix,latitude:Infinity}),"GPS_POSITION_INVALID"));
test("nonpositive accuracy rejected",()=>fails(()=>check(a,j,"worker",{...fix,accuracy:0}),"GPS_POSITION_INVALID"));
test("address edit invalidates old pin",()=>fails(()=>check({...a,street:"Kita g. 2"}),"GPS_OBJECT_PIN_REQUIRED"));
test("archived or suspended address denied",()=>{fails(()=>check({...a,archivedAt:now}),"PHOTO_ADDRESS_UNAVAILABLE");fails(()=>check({...a,status:"sustabdytas"}),"PHOTO_ADDRESS_UNAVAILABLE")});
test("wrong job address denied",()=>fails(()=>check(a,{...j,addressId:"other"}),"PHOTO_JOB_UNAVAILABLE"));
test("deleted job denied",()=>fails(()=>check(a,{...j,deletedAt:now}),"PHOTO_JOB_UNAVAILABLE"));
test("worker does not require GPS when object disabled even with old job flag",()=>expect(check({...a,gpsProtectionEnabled:false},j,"worker",null).mode==="none"));
test("ordinary admin job can upload without GPS",()=>expect(check({...a,gpsProtectionEnabled:false},{...j,gpsRequired:false},"admin",null).mode==="none"));
test("admin cannot override protected object",()=>fails(()=>check(a,j,"admin",null,"Darbo vietoje atliekama patikra"),"GPS_OVERRIDE_DENIED"));
test("worker cannot override",()=>fails(()=>check(a,j,"worker",null,"Darbo vietoje atliekama patikra"),"GPS_OVERRIDE_DENIED"));
test("admin reason too short denied",()=>fails(()=>check(a,j,"admin",null,"trumpa"),"GPS_OVERRIDE_DENIED"));
test("completion cannot use override",()=>fails(()=>check(a,j,"admin",null,"Darbo vietoje atliekama patikra","complete"),"GPS_OVERRIDE_DENIED"));
test("own committed photo and fresh position required",()=>expect(complete().mode==="gps_live"));
test("other uploader not accepted",()=>fails(()=>complete([{...photo,uploadedBy:"other"}]),"JOB_OWN_PHOTO_REQUIRED"));
test("pending or trashed evidence not accepted",()=>{fails(()=>complete([{...photo,state:"pending"}]),"JOB_OWN_PHOTO_REQUIRED");fails(()=>complete([{...photo,trashedAt:now}]),"JOB_OWN_PHOTO_REQUIRED")});
test("changed target revision requires new evidence",()=>fails(()=>complete([photo],fix,{...a,updatedAt:"changed"}),"JOB_OWN_PHOTO_REQUIRED"));
test("changed job revision requires new evidence",()=>fails(()=>complete([photo],fix,a,{...j,updatedAt:"changed"}),"JOB_OWN_PHOTO_REQUIRED"));
test("admin override photo cannot prove employee completion",()=>fails(()=>complete([{...photo,proofMode:"admin_override"}]),"JOB_OWN_PHOTO_REQUIRED"));
test("fresh GPS still required at completion",()=>fails(()=>complete([photo],{...fix,latitude:55}),"GPS_OUTSIDE_RADIUS"));
test("no raw device position in proof",()=>expect(!Object.hasOwn(check(),"latitude")&&!Object.hasOwn(check(),"longitude")));

test("missing object flag defaults off for every role",()=>{const {gpsProtectionEnabled,...off}=a;for(const role of ["worker","manager","admin"])expect(check(off,j,role,null).mode==="none");});
test("disabled object ignores supplied coordinates without validation",()=>expect(check({...a,gpsProtectionEnabled:false},j,"worker",{latitude:Infinity}).mode==="none"));
test("enabled object requires position for every role",()=>{for(const role of ["worker","manager","admin"])fails(()=>check(a,{...j,gpsRequired:false},role,null),"GPS_POSITION_INVALID");});
test("legacy 30m job radius ignored",()=>expect(check(a,j,"worker",{...fix,latitude:54.90035}).mode==="gps_live"));
test("legacy 100m job radius ignored",()=>fails(()=>check(a,{...j,gpsRadiusMeters:100},"worker",{...fix,latitude:54.9007}),"GPS_OUTSIDE_RADIUS"));
test("unprotected worker completion needs own photo but no GPS",()=>expect(complete([{...photo,proofMode:"none"}],null,{...a,gpsProtectionEnabled:false}).mode==="none"));
test("unprotected worker completion still requires photo",()=>fails(()=>complete([],null,{...a,gpsProtectionEnabled:false}),"JOB_OWN_PHOTO_REQUIRED"));
test("protected object rejects unverified photo",()=>fails(()=>complete([{...photo,proofMode:"none"}]),"JOB_OWN_PHOTO_REQUIRED"));
