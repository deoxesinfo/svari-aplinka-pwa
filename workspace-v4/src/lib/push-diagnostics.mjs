const descriptions=Object.freeze({
 PUSH_REDIRECT_BLOCKED:"Push paslauga grąžino peradresavimą. Saugumo sumetimais jis nebuvo vykdomas.",
 PUSH_NETWORK_DNS:"Siuntimo aplinka negalėjo nustatyti Push paslaugos tinklo adreso.",
 PUSH_NETWORK_TLS:"Siuntimo aplinkoje nepavyko užmegzti arba patikrinti saugaus TLS ryšio.",
 PUSH_NETWORK_CONNECTION:"Siuntimo aplinka pranešė apie nutrūkusį arba nepasiekiamą ryšį.",
 PUSH_NETWORK_TYPE_ERROR:"Fetch užklausa atmesta. Tiksli tinklo arba vykdymo aplinkos priežastis nepateikta.",
 PUSH_NETWORK_FAILED:"Siuntimo užklausa nepatvirtinta. Tikslesnės tinklo priežasties negauta.",
 PUSH_TIMEOUT:"Siuntimo užklausa viršijo laukimo laiką.",
 PUSH_ENDPOINT_INVALID:"Prenumeratos paslaugos adresas neleistinas.",
 PUSH_PAYLOAD_INVALID:"Nepavyko parengti pranešimo duomenų.",
 PUSH_AUTH_INVALID:"Prenumeratos šifravimo duomenys netinkami.",
 VAPID_CONFIG_INVALID:"Push autorizacijos konfigūracija netinkama.",
 VAPID_KEY_MISMATCH:"Serverio Push raktai nesutampa.",
 VAPID_SIGNATURE_INVALID:"Nepavyko patvirtinti serverio Push parašo.",
 PUSH_VAPID_FAILED:"Nepavyko parengti Push autorizacijos.",
 PUSH_ENCRYPTION_FAILED:"Nepavyko užšifruoti Push pranešimo.",
 PUSH_SUBSCRIPTION_UNAVAILABLE:"Aktyvi prenumerata serveryje nerasta.",
 PUSH_SUBSCRIPTION_KEY_MISMATCH:"Prenumeratos raktas nesutampa. Išjunkite ir vėl įjunkite pranešimus.",
 PUSH_TEST_DEVICE_OR_RATE_LIMIT:"Bandymas jau atliktas šią minutę arba įrenginio prenumerata neaktyvi.",
 PUSH_TEST_UNCONFIRMED:"Serveris nepatvirtino bandomojo pranešimo.",
 PUSH_PARTIAL_OR_UNCONFIRMED:"Ne visų įrenginių siuntimas patvirtintas.",
 PUSH_CLIENT_UNSUPPORTED:"Ši naršyklė arba įrenginio režimas nepalaiko Push. iPhone naudokite pagrindiniame ekrane įdiegtą programėlę.",
 PUSH_CLIENT_DENIED:"Naršyklės ar įrenginio pranešimų leidimas nesuteiktas. Patikrinkite šios svetainės ir sistemos leidimus.",
 PUSH_CLIENT_TIMEOUT:"Nepavyko laiku aktyvuoti service worker. Patikrinkite ryšį ir programėlės būseną.",
 PUSH_CLIENT_STATE_INVALID:"Naršyklės prenumeratos būsena netinkama. Patikrinkite registraciją ir bandykite atkurti prenumeratą.",
 PUSH_CLIENT_REQUEST_FAILED:"Programėlei nepavyko gauti patvirtinto serverio atsakymo.",
 PUSH_UNCONFIRMED:"Serveris nepatvirtino Push veiksmo.",
 PUSH_DISABLED:"Push siuntimas išjungtas.",
 PUSH_ACCESS_DENIED:"Šiai paskyrai Push veiksmas neleidžiamas.",
 LOGIN_REQUIRED:"Prisijunkite iš naujo.",
});
const reasons=new Set(["BadTtl","BadUrgency","BadWebPushRequest","BadWebPushTopic","VapidPkHashMismatch","IdleTimeout","BadAuthorizationHeader","BadJwtToken","BadVapidPublicKey","BadPath","MethodNotAllowed","PayloadTooLarge","TooManyRequests","InternalServerError","ServiceUnavailable","Shutdown"]);
export function safeDiagnosticCode(value){
 if(typeof value!=="string")return "PUSH_TEST_UNCONFIRMED";
 if(Object.hasOwn(descriptions,value))return value;
 const match=/^PUSH_HTTP_([1-5]\d\d)(?:_([A-Za-z]+))?$/.exec(value);
 return match&&(!match[2]||reasons.has(match[2]))?value:"PUSH_TEST_UNCONFIRMED";
}
export function formatPushDiagnostic(value,gone=false){
 const code=safeDiagnosticCode(value),http=/^PUSH_HTTP_([1-5]\d\d)/.exec(code);
 const explanation=gone?"Prenumerata nebegalioja. Pasirinkite „Atkurti pranešimus“ šiame įrenginyje.":descriptions[code]??(http?"Push paslauga atmetė užklausą (HTTP "+http[1]+").":"Push siuntimas nepatvirtintas.");
 return "Push siuntimas nepatvirtintas. Diagnostikos kodas: "+code+". "+explanation;
}

// A sent row with a diagnostic means at least one provider accepted, not all devices.
export function pushDeliveryLabel(status,code,labels){return status==="sent"&&code?"Dalinis Push siuntimas – ne visi įrenginiai patvirtinti":status&&Object.hasOwn(labels,status)?labels[status]:"Būsena nepatvirtinta";}
export function isExpiredPushCode(code){return typeof code==="string"&&/^PUSH_HTTP_(404|410)(?:_|$)/.test(code);}
