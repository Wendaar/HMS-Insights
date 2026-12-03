import {mountPlayerProfile} from './profile.js';
import {playerLoginURL} from './owner-session.js';
import {playerModuleIds} from '../widgets/definitions.js';
const root=document.querySelector('#app'),q=new URLSearchParams(location.search),lang=q.get('lang')==='en'?'en':'cs';document.documentElement.lang=lang;
if(location.pathname.startsWith('/control/')){const {mountPlayerManager}=await import('./manager.js');mountPlayerManager(root);}
else{
 const match=/^\/players\/([a-z0-9-]+)\/([a-f0-9-]{36})\/?$/i.exec(location.pathname);
 if(!match)root.textContent='Player not found / Hráč nebyl nalezen';
 else{
  const options={org:match[1],playerId:match[2],lang,standalone:true,...(q.has('modules')?{modules:q.get('modules').split(',')}:{}),initialScope:Object.fromEntries(['range','role','competitionId','seasonId','groupId','phaseId','teamId'].filter(k=>q.has(k)).map(k=>[k,q.get(k)])),widgetInstanceId:q.get('widgetInstanceId')};
  const login=()=>location.replace(playerLoginURL(options.org,location.pathname+location.search+location.hash));
  let access;try{const r=await fetch('/api/players?'+new URLSearchParams({org:options.org,action:'access'}),{cache:'no-store'});if(r.ok)access=await r.json();}catch{}
  if(access?.mode==='owner'&&!access.authorized)login();
  else mountPlayerProfile(root,{...options,...(access?.mode==='owner'?{preview:true,modules:options.modules??playerModuleIds,onAccessRequired:login}:{})});
 }
}
