export function playerReturnTo(value,org){
 try{
  if(!/^[a-z0-9-]+$/i.test(String(org)))return null;const u=new URL(value,'https://hms.invalid');
  if(u.origin!=='https://hms.invalid'||!new RegExp('^/players/'+String(org).replace(/[^a-z0-9-]/gi,'')+'/[a-f0-9-]{36}/?$','i').test(u.pathname))return null;
  const allowed=['lang','modules','range','role','competitionId','seasonId','groupId','phaseId','teamId','widgetInstanceId'];
  for(const key of [...u.searchParams.keys()])if(!allowed.includes(key))u.searchParams.delete(key);
  return u.pathname+u.search+(/^#(?:achievements|overview)(?:[/?].*)?$/.test(u.hash)?u.hash:'');
 }catch{return null;}
}
export const playerLoginURL=(org,returnTo)=>'/control/apps/player-profiles?'+new URLSearchParams({org,...(playerReturnTo(returnTo,org)?{returnTo:playerReturnTo(returnTo,org)}:{})});
export function mountOwnerLogin(root,{org,lang='cs',returnTo,onAuthenticated}){
 const en=lang==='en';root.className='pu-manager';
 root.innerHTML=`<a href="/control">HMS / CONTROL</a><h1>${en?'Owner sign-in':'Přihlášení vlastníka'}</h1><p>${en?'One sign-in for protected PHM profiles. The session expires after eight hours.':'Jedno přihlášení pro chráněné PHM profily. Relace vyprší za osm hodin.'}</p><form data-owner-login><label>${en?'Owner access code':'Přístupový kód vlastníka'}<input name="secret" type="password" autocomplete="off" required minlength="32"></label><button>${en?'Sign in':'Přihlásit se'}</button></form><p data-login-status role="status" aria-live="polite"></p>`;
 const form=root.querySelector('form'),status=root.querySelector('[data-login-status]');
 form.onsubmit=async e=>{
  e.preventDefault();const button=form.querySelector('button');button.disabled=true;
  try{
   const r=await fetch('/api/players?'+new URLSearchParams({org,action:'login'}),{method:'POST',cache:'no-store',credentials:'same-origin',headers:{authorization:'Bearer '+form.elements.secret.value.trim()}});
   if(!r.ok)throw Error('access');form.elements.secret.value='';
   const next=playerReturnTo(returnTo,org);if(next)location.replace(next);else onAuthenticated();
  }catch{status.textContent=en?'Sign-in failed. Check your owner code.':'Přihlášení se nezdařilo. Zkontrolujte kód vlastníka.';}
  finally{button.disabled=false;}
 };
}
