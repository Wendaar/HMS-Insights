import {cleanPlayerParams} from './player-url.js';
import {mountPlayerProfile} from './profile.js';
import {playerLoginURL} from './owner-session.js';
import {playerModuleIds} from '../widgets/definitions.js';
const root=document.querySelector('#app'),q=new URLSearchParams(cleanPlayerParams(Object.fromEntries(new URLSearchParams(location.search)))),lang=q.get('lang')==='en'?'en':'cs';document.documentElement.lang=lang;
if(location.pathname.startsWith('/control/')){const {mountPlayerManager}=await import('./manager.js');mountPlayerManager(root);}
else{
 const match=/^\/players\/([a-z0-9-]+)(?:\/([a-f0-9-]{36}))?\/?$/i.exec(location.pathname);
 if(!match)root.textContent='Player not found / Hráč nebyl nalezen';
 else{
  const options={org:match[1],playerId:match[2],lang,standalone:true,...(q.has('modules')?{modules:q.get('modules').split(',')}:{}),initialScope:Object.fromEntries(['range','role','competitionId','seasonId','groupId','phaseId','teamId'].filter(k=>q.has(k)).map(k=>[k,q.get(k)])),widgetInstanceId:q.get('widgetInstanceId')};
  const login=()=>location.replace(playerLoginURL(options.org,location.pathname+location.search+location.hash));
  let access;try{const r=await fetch('/api/players?'+new URLSearchParams({org:options.org,action:'access'}),{cache:'no-store'});if(r.ok)access=await r.json();}catch{}
  if(access?.mode==='owner'&&!access.authorized)login();
  else if(!options.playerId){if(access?.mode!=='owner'&&!access?.directory){root.textContent='Player Universe is not public / Hráči nejsou veřejní';}else{const {mountPlayerBrowser,ownerDirectoryInstance}=await import('./directory.js');let browser;const render=()=>{browser?.destroy();const query=new URLSearchParams(cleanPlayerParams(Object.fromEntries(new URLSearchParams(location.search))));browser=mountPlayerBrowser(root,{org:options.org,lang,preview:access.mode==='owner',privateOwner:access.mode==='owner',modules:playerModuleIds,instance:ownerDirectoryInstance(playerModuleIds),playerId:query.get('playerId'),initialRole:query.get('role')??undefined,initialSearch:query.get('q')??'',fullCatalog:true,useDefaultScope:!query.has('range')&&!['competitionId','seasonId','teamId'].some(k=>query.has(k)),initialDirectoryScope:Object.fromEntries(['competitionId','seasonId','teamId'].filter(k=>query.has(k)).map(k=>[k,query.get(k)])),onAccessRequired:login,onPlayerNavigate:(state,{replace})=>{const params=new URLSearchParams({lang,range:state.scope.seasonId?'season':'career',...(state.playerId?{playerId:state.playerId}:{}),...(state.role?{role:state.role}:{}),...(state.q?{q:state.q}:{}),...Object.fromEntries(Object.entries(state.scope).filter(([,v])=>v))});history[replace?'replaceState':'pushState'](null,'','/players/'+options.org+'?'+params+location.hash);}});};window.addEventListener('popstate',render);render();}}
  else mountPlayerProfile(root,{...options,...((access?.mode==='owner'||access?.directory)?{preview:access.mode==='owner',privateOwner:access.mode==='owner',modules:options.modules??playerModuleIds,...(access.mode==='owner'?{onAccessRequired:login}:{})}:{})});
 }
}
