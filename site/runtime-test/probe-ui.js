import {runProbe,validProbeCode} from './probe-client.js';
const form=document.getElementById('probe-form'),fields=document.getElementById('probe-fields'),input=document.getElementById('probe-code'),status=document.getElementById('probe-status');
const messages={INVALID_CODE:'Neteisingas testavimo kodo formatas.',DENIED:'Testas neautorizuotas. Patikrinkite kodo galiojimą ir Preview konfigūraciją.',RUNTIME_UNCONFIRMED:'Kriptografijos runtime nepatvirtintas. Autentifikacijos neaktyvuoti.',PASS:'PASS – Cloudflare serveryje sėkmingai patikrinta PBKDF2-SHA256 (600 000 iteracijų).',UNREACHABLE:'Nepavyko gauti patvirtinto serverio atsakymo. Automatiškai nekartojama.'};
let busy=false;
if(window.isSecureContext&&location.protocol==='https:'){fields.disabled=false;status.textContent='Parengta. Įveskite trumpalaikį PROBE kodą.';}else{status.textContent='Reikalinga saugi HTTPS aplinka.';}
form.addEventListener('submit',async e=>{e.preventDefault();if(busy||fields.disabled)return;
 let code=input.value;input.value='';
 if(!validProbeCode(code)){status.textContent=messages.INVALID_CODE;code='';return;}
 busy=true;fields.disabled=true;status.textContent='Vykdomas serverio testas…';
 try{const pending=runProbe(code);code='';status.textContent=messages[await pending]??messages.RUNTIME_UNCONFIRMED;}
 finally{code='';busy=false;fields.disabled=false;}
});
