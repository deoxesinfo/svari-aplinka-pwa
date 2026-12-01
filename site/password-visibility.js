const password=document.getElementById('password');
const toggle=document.getElementById('password-toggle');
const form=document.getElementById('login-form');
if(password&&toggle&&form){
 const show=visible=>{
  password.type=visible?'text':'password';
  toggle.setAttribute('aria-pressed',String(visible));
  toggle.setAttribute('aria-label',visible?'Paslėpti slaptažodį':'Rodyti slaptažodį');
 };
 show(false);
 toggle.hidden=false;
 toggle.addEventListener('click',()=>show(password.type==='password'));
 form.addEventListener('submit',()=>show(false),true);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)show(false);});
 window.addEventListener('pagehide',()=>show(false));
}
