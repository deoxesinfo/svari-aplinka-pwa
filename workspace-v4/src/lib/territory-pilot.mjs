import {normalizeTerritoryInfo} from "./address-extensions.mjs";
// This first import is limited to one approved existing address, not a bulk importer.
export const PILOT_ADDRESS=Object.freeze({id:"8a413156-5b3d-478b-846b-9a10a6a23987",street:"V. Krėvės pr. 65",city:"Kaunas"});
export const PILOT_TEST_HOST="feat-sa-v4-photo-ui.svari-aplinka-pwa.pages.dev";
export const PILOT_FIELDS=Object.freeze({territoryAreaM2:6337,propertyAdministrator:"Bustas",territoryAreaOutdated:true,territoryObservations:"Seni plotai, turi būti atnaujinti."});
export const PILOT_IMAGE_SHA="1c891a2d17022f3138091987198805c8bab6c028838fb8c470c51286ae925a2c";
export const PILOT_PHOTO_ID="1c891a2d-1702-42f3-9809-1987198805c8";
export function isPilotAddress(a){return !!a&&a.street===PILOT_ADDRESS.street&&a.city===PILOT_ADDRESS.city&&!a.archivedAt&&!a.deletedAt;}
export function pilotPatch(a){if(!isPilotAddress(a))throw Error("IMPORT_ADDRESS_MISMATCH");const p=normalizeTerritoryInfo(PILOT_FIELDS);for(const [k,v] of Object.entries(p))if(a[k]!=null&&a[k]!==""&&a[k]!==v&&!(k==="territoryAreaM2"&&a.id===PILOT_ADDRESS.id&&a[k]===556))throw Error("IMPORT_FIELD_CONFLICT");return Object.fromEntries(Object.entries(p).filter(([k,v])=>a[k]!==v));}
export function pilotManifest(m){
 if(!m||typeof m!=="object"||Object.keys(m).sort().join(",")!=="address,fields,imageBase64,imageSha256,schema"||m.schema!=="sa-territory-pilot-v1"||JSON.stringify(m.address)!==JSON.stringify(PILOT_ADDRESS)||JSON.stringify(m.fields)!==JSON.stringify(PILOT_FIELDS)||m.imageSha256!==PILOT_IMAGE_SHA||typeof m.imageBase64!=="string"||m.imageBase64.length>1000000||m.imageBase64.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(m.imageBase64))throw Error("IMPORT_FILE_INVALID");
 return m;
}
