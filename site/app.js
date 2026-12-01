const status=document.getElementById("status");
try{const r=await fetch("/api/health",{cache:"no-store",credentials:"same-origin",redirect:"error"});const data=await r.json();status.textContent=r.ok&&data.ok===true&&data.version==="4.0.0-p1"?"D1 TEST ryšys patvirtintas. Prisijungimas dar neaktyvus.":"D1 TEST parengtis nepatvirtinta.";}catch{status.textContent="D1 TEST ryšio patikrinti nepavyko.";}
if("serviceWorker" in navigator&&window.isSecureContext){navigator.serviceWorker.register("/sw.js",{scope:"/"}).catch(()=>{});}
