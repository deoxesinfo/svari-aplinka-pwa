const el=id=>document.getElementById(id);
const preview=location.hostname==='feat-sa-v4-photo-ui.svari-aplinka-pwa.pages.dev';
el('preview-tag').hidden=!preview;
const fields=[...document.querySelectorAll('fieldset')];
let ready=false,busy=false,bootstrapReady=false,initializing=true,invitationVerified=false;
const reset=location.pathname.replace(/\/$/,'')==='/account/reset';
const activation=reset||location.pathname.replace(/\/$/,'')==='/account/activate';
let token='';
if(activation){
 const p=new URLSearchParams(location.hash.slice(1));const t=p.get('token');
 if([...p.keys()].length===1&&typeof t==='string'&&/^[A-Za-z0-9_-]{43}$/.test(t))token=t;
 if(location.hash)history.replaceState(null,'',location.pathname);
}
function view(name){for(const id of ['login','activate','dashboard'])el(id+'-view').hidden=id!==name;}
function status(message){el('status').textContent=message;}
function lock(){
 for(const f of fields)f.disabled=busy||!!(f.closest('#activate-view')&&(!ready||!token||!invitationVerified));
 el('login-form').querySelector('button[type="submit"]').disabled=busy||initializing;
 el('logout').disabled=busy;el('bootstrap').disabled=busy||!bootstrapReady;el('bootstrap-view').hidden=!bootstrapReady||activation;
}
function diagnostic(r,fallback){
 const messages={ADMIN_DB_MISSING:'Duomenų bazės ryšys nesukonfigūruotas (ADMIN_DB_MISSING).',ADMIN_USERNAME_INVALID:'Netinkama administratoriaus vardo konfigūracija (ADMIN_USERNAME_INVALID).',ADMIN_PASSWORD_INVALID:'Netinkama administratoriaus slaptažodžio konfigūracija (ADMIN_PASSWORD_INVALID).',ADMIN_RATE_SECRET_INVALID:'Netinkama prisijungimo ribojimo rakto konfigūracija (ADMIN_RATE_SECRET_INVALID).',LOGIN_THROTTLE_UNAVAILABLE:'Nepavyko patvirtinti bandymų ribojimo (LOGIN_THROTTLE_UNAVAILABLE).',LOGIN_CRYPTO_UNAVAILABLE:'Kriptografijos patikra nepasiekiama (LOGIN_CRYPTO_UNAVAILABLE).',LOGIN_SESSION_UNAVAILABLE:'Sesijos generavimas nepasiekiamas (LOGIN_SESSION_UNAVAILABLE).',LOGIN_D1_LOOKUP_UNAVAILABLE:'Paskyros patikra nepasiekiama (LOGIN_D1_LOOKUP_UNAVAILABLE).',LOGIN_D1_SESSION_UNAVAILABLE:'Sesijos įrašymas nepasiekiamas (LOGIN_D1_SESSION_UNAVAILABLE).',LOGIN_D1_BOOTSTRAP_UNAVAILABLE:'Pirmos paskyros sukūrimas nepatvirtintas (LOGIN_D1_BOOTSTRAP_UNAVAILABLE).',LOGIN_BOOTSTRAP_BLOCKED:'Tapatybių lentelės neatitinka naujos paskyros sąlygų (LOGIN_BOOTSTRAP_BLOCKED).',ORIGIN_DENIED:'Serveris atmetė šį adresą (ORIGIN_DENIED).',AUTH_DISABLED:'Autentifikacija neaktyvi (AUTH_DISABLED).',ADMIN_CONFIG_INVALID:'Administratoriaus konfigūracija neparengta (ADMIN_CONFIG_INVALID).',AUTH_STATUS_UNCONFIRMED:'Autentifikacijos būsenos patikrinti nepavyko (AUTH_STATUS_UNCONFIRMED).',LOGIN_UNAVAILABLE:'Prisijungimo paslauga nepasiekiama (LOGIN_UNAVAILABLE).',LOGIN_KDF_UNAVAILABLE:'Slaptažodžio kriptografijos patikra nepasiekiama (LOGIN_KDF_UNAVAILABLE).',REDEMPTION_KDF_UNAVAILABLE:'Slaptažodžio apsaugos operacija nepatvirtinta (REDEMPTION_KDF_UNAVAILABLE).',REDEMPTION_D1_UNCONFIRMED:'Aktyvavimo duomenų bazės transakcija nepatvirtinta (REDEMPTION_D1_UNCONFIRMED).',REDEMPTION_UNCONFIRMED:'Aktyvavimo būsenos patvirtinti nepavyko (REDEMPTION_UNCONFIRMED).',LOGIN_DENIED:'Prieiga atmesta (LOGIN_DENIED).',INVALID_LOGIN_INPUT:'Patikrinkite prisijungimo duomenų formatą (INVALID_LOGIN_INPUT).',ACCESS_UNAVAILABLE:'Sesijos patikra nepasiekiama (ACCESS_UNAVAILABLE).'};
 const code=r?.data?.code;
 if(typeof code==='string'&&Object.hasOwn(messages,code))return messages[code];
 return Number.isInteger(r?.status)?fallback+' (HTTP '+r.status+').':fallback+'.';
}
async function requestJson(path,opts){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),['/api/auth/redeem','/api/auth/reset','/api/auth/login'].includes(path)?25000:8000);
 try{const r=await fetch(path,{...opts,signal:controller.signal});let data;try{data=await r.json();}catch{data=null;}return {status:r.status,data:data&&typeof data==='object'&&!Array.isArray(data)?data:{}};}
 finally{clearTimeout(timer);}
}
async function api(action,method='GET',body){const opts={method,credentials:action==='bootstrap'?'omit':'same-origin',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'};if(body!==undefined){opts.headers={'content-type':'application/json'};opts.body=JSON.stringify(body);}return requestJson('/api/auth/'+action,opts);}
// Carry only the bounded, non-authoritative owner-review fragment across a normal login.
function ownerReviewDestination(role){
 const h=location.hash,prefix='#/nustatymai/gpt?permissionDraft=';
 if(activation||role!=='admin'||location.pathname!=='/'||typeof h!=='string'||!h.startsWith(prefix)||h.length>prefix.length+12000||h.length===prefix.length||h.slice(prefix.length).includes('&'))return '/workspace/';
 return '/workspace/'+h;
}
async function access(){const r=await api('access');if(r.status===200&&r.data.ok===true&&['admin','manager','worker'].includes(r.data.role)&&typeof r.data.user?.displayName==='string'){ready=true;view('dashboard');status('Atidaroma valdymo panelė…');location.replace(ownerReviewDestination(r.data.role));return true;}if(r.status!==401)throw Error(diagnostic(r,'Sesijos patikra nepatvirtinta'));view(activation&&token?'activate':'login');return false;}
async function run(fn,allowed=ready){if(!allowed||busy||initializing)return;busy=true;lock();try{await fn();}catch{status('Veiksmo patvirtinti nepavyko. Automatiškai nekartojama.');}finally{busy=false;lock();}}
el('bootstrap').addEventListener('click',()=>run(async()=>{bootstrapReady=false;const r=await api('bootstrap','POST');status(r.status===200&&r.data.accepted===true&&r.data.kdf===true?'Kvietimą priėmė laiškų tiekėjas. Patikrinkite administracijos el. paštą.':r.data.code==='KDF_UNAVAILABLE'?'Kriptografijos patikra nepavyko. Paskyra nesukurta.':'Kvietimas nepatvirtintas. Nekartokite, kol administratorius nepatikrino būsenos.');},bootstrapReady));
el('login-form').addEventListener('submit',e=>{e.preventDefault();run(async()=>{const identifier=el('email').value.trim(),password=el('password').value;el('password').value='';status('Tikrinami prisijungimo duomenys…');let r;try{r=identifier.includes('@')?await api('login','POST',{email:identifier,password}):await api('admin-login','POST',{username:identifier,password});}catch{status('Prisijungimo ryšys nutrūko arba baigėsi laikas. Automatiškai nekartojama.');return;}if(r.status!==200||r.data.ok!==true){status(r.status===401?'Neteisingi prisijungimo duomenys.':r.status===429?'Per daug bandymų. Pabandykite vėliau.':diagnostic(r,'Prisijungimas nepatvirtintas'));return;}try{if(!await access())status('Sesijos patvirtinti nepavyko.');}catch{status('Prisijungimo atsakymas gautas, tačiau sesijos patikra nepatvirtinta.');}},true);});
el('activate-form').addEventListener('submit',e=>{e.preventDefault();run(async()=>{if(!token||!invitationVerified)return;const password=el('new-password').value;if(Array.from(password).length<12){status('Slaptažodis turi būti bent 12 simbolių.');return;}if(password!==el('confirm-password').value){status('Slaptažodžiai nesutampa.');return;}el('new-password').value='';el('confirm-password').value='';const r=await api(reset?'reset':'redeem','POST',{token,password});if(r.status!==200||r.data.ok!==true){status(r.status===429?'Per daug bandymų. Pabandykite vėliau.':r.status===400?'Kvietimas negalioja arba jau panaudotas. Jeigu slaptažodis jau nustatytas, grįžkite į prisijungimą arba paprašykite atkūrimo nuorodos.':diagnostic(r,'Paskyros aktyvavimas nepatvirtintas'));return;}token='';invitationVerified=false;history.replaceState(null,'','/');view('login');if(typeof r.data.email==='string')el('email').value=r.data.email;try{if(await access())return;}catch{/* Known redeemed: never return to activation. */}status('Paskyra aktyvuota. Prisijunkite nustatytu slaptažodžiu.');});});
el('logout').addEventListener('click',()=>run(async()=>{const r=await api('logout','POST');if(r.status!==200||r.data.ok!==true)throw Error('LOGOUT_UNCONFIRMED');try{const sub=await (await navigator.serviceWorker?.getRegistration('/'))?.pushManager.getSubscription();if(sub)await sub.unsubscribe();}catch{}if(await access())throw Error('LOGOUT_UNCONFIRMED');status('Atsijungta.');}));
if(reset){el('activate-view').querySelector('h2').textContent='Slaptažodžio atkūrimas';el('activate-view').querySelector('.notice').textContent='Nustatykite naują slaptažodį. Nuoroda vienkartinė, senos sesijos bus atšauktos.';}
view(activation?'activate':'login');lock();
let stage='D1';
try{
 const health=await requestJson('/api/health',{cache:'no-store',credentials:'same-origin',redirect:'error'});
 if(health.status!==200||health.data.ok!==true||health.data.version!=='4.0.0-p3'){status(diagnostic(health,'D1 parengtis nepatvirtinta'));}
 else{
  stage='AUTH';const r=await api('status');
  if(r.status!==200||r.data.ok!==true){status(diagnostic(r,'Autentifikacijos parengtis nepatvirtinta'));}
  else{
   bootstrapReady=r.data.bootstrapAvailable===true;ready=r.data.enabled===true;
   if(activation){
    if(!token||!ready){if(!token&&ready){try{if(await access()){/* Existing verified session redirects. */}else{view('activate');status('Kvietimas nepasiekiamas arba negalioja. Atidarykite originalią administratoriaus atsiųstą nuorodą.');}}catch{view('activate');status('Sesijos patikra nepasiekiama.');}}else status('Kvietimas nepasiekiamas arba negalioja. Atidarykite originalią administratoriaus atsiųstą nuorodą.');}
    else{stage='INVITATION';const info=await api(reset?'reset-info':'invite-info','POST',{token});
     if(info.status===200&&info.data.ok===true&&typeof info.data.email==='string'&&typeof info.data.displayName==='string'){
      el('activation-name').textContent=info.data.displayName;el('activation-email').value=info.data.email;el('activation-identity').hidden=false;invitationVerified=true;status('Nustatykite savo slaptažodį.');
     }else status(info.status===429?'Per daug bandymų. Pabandykite vėliau.':info.status===400?'Kvietimas negalioja arba jau panaudotas. Paprašykite naujos nuorodos.':diagnostic(info,'Kvietimo patikros paslauga nepasiekiama. Atidarykite originalią nuorodą vėliau'));
    }
   }
   else if(ready){stage='SESSION';if(!await access())status('Galite prisijungti.');}
   else status(bootstrapReady?'Parengta pirmojo administratoriaus kvietimui.':diagnostic(r,'Autentifikacija neaktyvi'));
  }
 }
}catch{ready=false;bootstrapReady=false;status('Nepavyko patvirtinti serverio ryšio ('+stage+').');}
finally{initializing=false;lock();}
if('serviceWorker' in navigator&&window.isSecureContext){navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(()=>{});}
