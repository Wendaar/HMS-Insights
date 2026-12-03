import {mountPlayerProfile} from './profile.js';
const root=document.querySelector('#app'),q=new URLSearchParams(location.search),lang=q.get('lang')==='en'?'en':'cs';document.documentElement.lang=lang;
if(location.pathname.startsWith('/control/')){const {mountPlayerManager}=await import('./manager.js');mountPlayerManager(root);}
else{
 const match=/^\/players\/([a-z0-9-]+)\/([a-f0-9-]{36})\/?$/i.exec(location.pathname);
 if(!match)root.textContent='Player not found / Hráč nebyl nalezen';
 else{
  const options={org:match[1],playerId:match[2],lang,standalone:true,...(q.has('modules')?{modules:q.get('modules').split(',')}:{}),initialScope:Object.fromEntries(['range','role','competitionId','seasonId','groupId','phaseId','teamId'].filter(k=>q.has(k)).map(k=>[k,q.get(k)])),widgetInstanceId:q.get('widgetInstanceId')};
  const accessUrl='/api/players?'+new URLSearchParams({org:options.org,action:'access'});
  let ownerMode=false;
  try{const r=await fetch(accessUrl,{cache:'no-store'});ownerMode=r.ok&&(await r.json()).mode==='owner';}catch{}
  if(!ownerMode)mountPlayerProfile(root,options);
  else{
   const en=lang==='en';
   root.innerHTML=`<section class="pu-manager"><h1>${en?'Private Player Universe':'Privátní Player Universe'}</h1><p>${en?'Owner-only PHM access. Public profiles remain disabled.':'Přístup pouze pro vlastníka PHM. Veřejné profily zůstávají vypnuté.'}</p><form data-owner-access><label>${en?'Owner-only access code':'Přístupový kód pouze vlastníka'}<input name="secret" type="password" autocomplete="off" required minlength="32"></label><button>${en?'Open private profile':'Otevřít privátní profil'}</button></form><p data-access-status role="status" aria-live="polite"></p></section><div data-private-profile></div>`;
   const form=root.querySelector('[data-owner-access]'),status=root.querySelector('[data-access-status]'),profileRoot=root.querySelector('[data-private-profile]');let mounted;
   form.onsubmit=async e=>{
    e.preventDefault();const secret=form.elements.secret.value.trim(),button=form.querySelector('button');button.disabled=true;
    try{
     const r=await fetch(accessUrl,{cache:'no-store',headers:{authorization:'Bearer '+secret}}),d=await r.json();
     if(!r.ok||d.mode!=='owner'||d.authorized!==true)throw Error('access');
     mounted?.destroy();mounted=mountPlayerProfile(profileRoot,{...options,secret,preview:true});status.textContent='';
    }catch{mounted?.destroy();mounted=null;profileRoot.replaceChildren();status.textContent=en?'Owner access could not be verified. Check your code and try again.':'Přístup vlastníka se nepodařilo ověřit. Zkontrolujte kód a zkuste to znovu.';}
    finally{button.disabled=false;}
   };
  }
 }
}
