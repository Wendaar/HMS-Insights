import {extrasSelection,openExtras} from './extras.js';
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
  const options={org:match[1],playerId:match[2],lang,standalone:true,embed:q.get('embed')==='1',portalPage:q.get('portalPage')==='players'?'players':undefined,directoryNavigation:true,...(q.has('modules')?{modules:q.get('modules').split(',')}:{}),initialScope:Object.fromEntries(['range','role','competitionId','seasonId','groupId','phaseId','teamId'].filter(k=>q.has(k)).map(k=>[k,q.get(k)])),widgetInstanceId:q.get('widgetInstanceId')};
  const login=()=>location.replace(playerLoginURL(options.org,location.pathname+location.search+location.hash));
  let access;try{const r=await fetch('/api/players?'+new URLSearchParams({org:options.org,action:'access'}),{cache:'no-store'});if(r.ok)access=await r.json();}catch{}
  const extras=q.get('entry')==='extras' && options.org.toLowerCase()==='phm' && !options.embed && !options.portalPage && !options.widgetInstanceId && access?.mode==='public' && access.directory;
  if(extras && options.playerId){
    options.extras=true;
    options.onUnavailable=()=>{
      const selection=extrasSelection(options.org);
      if(selection.read()!==options.playerId)return false;
      selection.save(null);
      location.replace('/players/'+options.org+'?entry=extras&lang='+lang+'&reset=1');
      return true;
    };
  }
  if(access?.mode==='owner'&&!access.authorized){if(options.embed){root.textContent=lang==='en'?'Private profile. Open securely in HMS.':'Soukromý profil. Otevřete jej bezpečně v HMS.';const link=document.createElement('a');link.textContent=lang==='en'?'Open profile':'Otevřít profil';link.href=playerLoginURL(options.org,location.pathname+'?lang='+lang);link.target='_blank';link.rel='noopener';root.append(document.createElement('br'),link);}else login();}
  else if(extras && !options.playerId){
    const {mountPlayerBrowser,ownerDirectoryInstance}=await import('./directory.js');
    openExtras(root,options,q,playerModuleIds,mountPlayerBrowser,ownerDirectoryInstance(playerModuleIds));
  }
  else if(!options.playerId){if(access?.mode!=='owner'&&!access?.directory){root.textContent='Player Universe is not public / Hráči nejsou veřejní';}else{const {mountPlayerBrowser,ownerDirectoryInstance}=await import('./directory.js');let browser;const render=()=>{browser?.destroy();const query=new URLSearchParams(cleanPlayerParams(Object.fromEntries(new URLSearchParams(location.search))));browser=mountPlayerBrowser(root,{org:options.org,lang,preview:access.mode==='owner',privateOwner:access.mode==='owner',modules:playerModuleIds,instance:ownerDirectoryInstance(playerModuleIds),playerId:query.get('playerId'),initialRole:query.get('role')??undefined,initialSearch:query.get('q')??'',fullCatalog:true,directoryNavigation:true,useDefaultScope:!query.has('range')&&!['competitionId','seasonId','teamId'].some(k=>query.has(k)),initialDirectoryScope:Object.fromEntries(['competitionId','seasonId','teamId'].filter(k=>query.has(k)).map(k=>[k,query.get(k)])),onAccessRequired:login,onPlayerNavigate:(state,{replace})=>{const params=new URLSearchParams({lang,range:state.scope.seasonId?'season':'career',...(state.playerId?{playerId:state.playerId}:{}),...(state.role?{role:state.role}:{}),...(state.q?{q:state.q}:{}),...Object.fromEntries(Object.entries(state.scope).filter(([,v])=>v))});history[replace?'replaceState':'pushState'](null,'','/players/'+options.org+'?'+params+location.hash);}});};window.addEventListener('popstate',render);render();}}
  else mountPlayerProfile(root,{...options,...((access?.mode==='owner'||access?.directory)?{preview:access.mode==='owner',privateOwner:access.mode==='owner',modules:options.modules??playerModuleIds,...(access.mode==='owner'?{onAccessRequired:login}:{})}:{})});
 }
}
