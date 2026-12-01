import {mountPlayerProfile} from './profile.js';
const root=document.querySelector('#app'),q=new URLSearchParams(location.search),lang=q.get('lang')==='en'?'en':'cs';document.documentElement.lang=lang;
if(location.pathname.startsWith('/control/')){const {mountPlayerManager}=await import('./manager.js');mountPlayerManager(root);}
else{const match=/^\/players\/([a-z0-9-]+)\/([a-f0-9-]{36})\/?$/i.exec(location.pathname);if(match)mountPlayerProfile(root,{org:match[1],playerId:match[2],lang,standalone:true,initialScope:Object.fromEntries(['range','role','competitionId','seasonId','groupId','phaseId','teamId'].filter(k=>q.has(k)).map(k=>[k,q.get(k)])),widgetInstanceId:q.get('widgetInstanceId')});else root.textContent='Player not found / Hráč nebyl nalezen';}
