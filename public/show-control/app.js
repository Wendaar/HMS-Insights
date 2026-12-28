import {AnnouncerClient,announcerConfig,janVoice} from './announcer.js';
import {VoiceChain} from './voice-chain.js';
import {cues,adCues,cueChannel,reconcile,profileKeys,ledgerKey,signature,finishAnnouncement,sponsorAds} from './model.js';
import {ShowAudio} from './audio.js';
import {effectSlots,quickAnnouncements,normalizeGoal,announcementPlan,manualPenalty,goalTemplates,templateParts} from './arena.js';
import {defaultPronunciations,pronunciationRules} from './speech.js';
import {fetchSponsorCatalog} from '../sponsors/model.js';
import {resolveMedia,mediaAssetUrl,resolveButtonColor} from '../media-mapping/model.js';
import {loadStudioAsset,saveStudioAsset,removeStudioAsset} from '../studio/preferences.js';
const $=id=>document.getElementById(id),option=(value,label)=>{const o=document.createElement('option');o.value=value;o.textContent=label;return o;};
const notice=message=>{$('notice').textContent=message??'';};
const selectionDetails=document.createElement('details');selectionDetails.id='matchSettings';selectionDetails.open=true;
const selectionSummary=document.createElement('summary');selectionSummary.textContent='Zápas a organizace';selectionDetails.append(selectionSummary);
const selection=document.querySelector('.selection');selection.before(selectionDetails);selectionDetails.append(selection);
document.querySelector('#settings h2').after(selectionDetails);
$('openSettings').onclick=()=>{selectionDetails.open=true;selectionDetails.scrollIntoView({behavior:'smooth',block:'start'});};
let orgs=[],selected=null,events=[],generation=0,browseVersion=0,offset=0,timer,controller,liveReady=false,lastRead=0,padVersion=0,pollInFlight=null;
let catalog=null,sponsorVersion=0,activeAnnouncement=null;
let centralMedia=null,mappingVersion=0,liveSnapshot=null,arenaSession=null,colorEditing=false,editingPad=null;
const remote=()=>['live','hybrid'].includes(mode());
const assets=new Map(),synth=globalThis.speechSynthesis;
const audio=new ShowAudio({onChange:message=>{if(message)notice(message);const tracks=Object.entries(audio.tracks).map(([channel,t])=>`${channel==='bed'?'Hudba':channel==='voice'?'Hlasatel':'Efekt'}: ${t.label}`).join(' · ');$('now').textContent=(audio.preparing?'Připravuji AI hlášení…'+(tracks?' · ':''):'')+tracks||(audio.speaking?'Hlasatel · sekvence probíhá':'Žádný zvuk nehraje');if(audio.lastError){$('announcerError').textContent=audio.lastError.message+(audio.lastError.partial?' Část hlášení již mohla zaznít.':'');$('fallbackSystem').hidden=false;}else{$('announcerError').textContent='';$('fallbackSystem').hidden=true;}syncActivePads();updateAnnouncerStatus();}});
const org=()=>$('org').value,mode=()=>$('mode').value,gameId=()=>selected?.id??'no-game';
const team=side=>mode()==='test'?`test-${side}`:selected?.[side]?.id;
const arenaKey=()=>`show:arena:v2:${org()}${mode()==='hybrid'?':hybrid:'+$('game').value:''}`;
const readLocal=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
function writeLocal(key,value){try{localStorage.setItem(key,JSON.stringify(value));}catch{notice('Nastavení nelze uložit v tomto prohlížeči.');}}
const hypeKey=()=>`show:hype:v2:${org()}:${gameId()}`;
function loadArena(){arenaSession=readLocal(arenaKey(),null);if(!arenaSession||typeof arenaSession.id!=='string')arenaSession={id:'arena-'+crypto.randomUUID(),home:{name:''},away:{name:''}};for(const side of ['home','away']){const t=arenaSession[side]??{};$(side+'Name').value=t.name??'';$(side+'Short').value=t.shortName??'';$(side+'Pronunciation').value=t.pronunciation??'';}writeLocal(arenaKey(),arenaSession);}
function syncArena(){const saved=readLocal(hypeKey(),'neutral');$('hype').value=['neutral','home','away'].includes(saved)?saved:'neutral';$('manualTeams').hidden=!['manual','hybrid'].includes(mode());renderHype();}
function arenaTeams(){return Object.fromEntries(['home','away'].map(side=>[side,{...selected?.[side],...(mode()==='manual'?arenaSession?.[side]:{}),...(mode()==='hybrid'&&arenaSession?.[side]?.name?arenaSession[side]:{})}]));}
function syncActivePads(){for(const b of document.querySelectorAll('[data-play-id]')){const active=b.dataset.playId===audio.activeId;b.classList.toggle('is-active',active);b.setAttribute('aria-pressed',String(active));}}
function applyPronunciations(){audio.pronunciations=[...['home','away'].flatMap(side=>{const t=arenaTeams()[side];return t?.name&&t?.pronunciation?[[t.name,t.pronunciation]]:[];}),...pronunciationRules($('pronunciations').value)];}

async function loadCentralMedia(){const version=++mappingVersion,current=org();$('mappingLink').href='/media-mapping?'+new URLSearchParams({org:current});try{const data=await get('/api/media-mapping?'+new URLSearchParams({org:current}));if(version!==mappingVersion||org()!==current)return;if(data.org!==current||data.config?.org!==current||!Array.isArray(data.assets))throw new Error();centralMedia=data;loadAnnouncerSettings();$('mediaStatus').textContent=data.storageReady?`${data.sandbox?'PREVIEW · ':''}Centrální knihovna · ${data.config.bindings.length} zveřejněných přiřazení`:'Centrální ukládání není připojené. Dostupné jsou jen místní testovací zvuky.';}catch{if(version!==mappingVersion||org()!==current)return;$('mediaStatus').textContent=centralMedia?'Knihovnu se nepodařilo obnovit. Používá se poslední načtené přiřazení.':'Centrální knihovna není dostupná. Místní testy zůstávají dostupné.';}}
const validGame=id=>typeof id==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id);
const pollMs=()=>Number($('pollInterval').value)*1000;
const staleMs=()=>Math.max(45000,pollMs()+20000);
function rememberSelection(){try{localStorage.setItem('show:last-org:v1',org());localStorage.setItem(`show:selection:v1:${org()}`,JSON.stringify({mode:mode(),gameId:remote()&&validGame(selected?.id)?selected.id:null,label:selected?.home&&selected?.away?`${selected.home.name} × ${selected.away.name}`:'Obnovený zápas',filter:$('filter').value}));}catch{notice('Vybraný zápas nelze v tomto prohlížeči zapamatovat.');}}
function restoreSelection(){try{const saved=JSON.parse(localStorage.getItem(`show:selection:v1:${org()}`)??'null');if(!saved)return;if(['live','hybrid','manual','test'].includes(saved.mode))$('mode').value=saved.mode;if([...$('filter').options].some(o=>o.value===saved.filter))$('filter').value=saved.filter;if(['live','hybrid'].includes(saved.mode)&&validGame(saved.gameId)){$('game').append(option(saved.gameId,typeof saved.label==='string'?saved.label.slice(0,240):'Obnovený zápas'));$('game').value=saved.gameId;}}catch{}}
function saveVoice(){
  updateSliderValues();
  audio.rate=Number($('rate').value);audio.pitch=Number($('pitch').value);audio.pauseMs=Number($('speechPause').value);
  audio.volume=Number($('volume').value)/100;audio.effectVolume=Number($('effectVolume').value)/100;audio.voiceVolume=Number($('voiceVolume').value)/100;audio.duck=Number($('duck').value)/100;audio.duckEnabled=$('duckEnabled').checked;
  applyPronunciations();audio.levels();writeLocal(`show:voice:v1:${org()}`,{rate:audio.rate,pitch:audio.pitch,pauseMs:audio.pauseMs,pronunciations:$('pronunciations').value.slice(0,12000),pollInterval:$('pollInterval').value,voice:$('voice').value,volume:audio.volume,effectVolume:audio.effectVolume,voiceVolume:audio.voiceVolume,duck:audio.duck,duckEnabled:audio.duckEnabled});
}
function loadVoice(){
  const saved=readLocal(`show:voice:v1:${org()}`,{}),bounded=(key,min,max,fallback)=>Number.isFinite(saved[key])&&saved[key]>=min&&saved[key]<=max?saved[key]:fallback;
  $('rate').value=bounded('rate',.75,1.5,1.15);$('pitch').value=bounded('pitch',.5,1.5,1);$('speechPause').value=bounded('pauseMs',0,600,100);
  $('pronunciations').value=typeof saved.pronunciations==='string'?saved.pronunciations.slice(0,12000):defaultPronunciations.map(r=>r.join(' = ')).join('\n');
  $('pollInterval').value=['10','30'].includes(saved.pollInterval)?saved.pollInterval:'30';
  for(const [id,key,fallback] of [['volume','volume',.65],['effectVolume','effectVolume',.65],['voiceVolume','voiceVolume',1],['duck','duck',.12]])$(id).value=bounded(key,0,1,fallback)*100;
  $('duckEnabled').checked=saved.duckEnabled===true;voices();
  audio.rate=Number($('rate').value);audio.pitch=Number($('pitch').value);audio.pauseMs=Number($('speechPause').value);audio.volume=Number($('volume').value)/100;audio.effectVolume=Number($('effectVolume').value)/100;audio.voiceVolume=Number($('voiceVolume').value)/100;audio.duck=Number($('duck').value)/100;audio.duckEnabled=$('duckEnabled').checked;applyPronunciations();audio.levels();updateSliderValues();
}
for(const id of ['rate','pitch','speechPause','pronunciations','volume','effectVolume','voiceVolume','duck','duckEnabled','voice'])$(id).onchange=saveVoice;
for(const id of ['rate','pitch','speechPause','volume','effectVolume','voiceVolume','duck'])$(id).oninput=saveVoice;
$('pollInterval').onchange=()=>{saveVoice();if(selected&&remote()){clearTimeout(timer);timer=setTimeout(()=>poll(),pollMs());}};
const activeAds=()=>[...sponsorAds(catalog,org(),[team('home'),team('away')],$('sponsorScope').value),...readAds()];
async function loadSponsors(){const version=++sponsorVersion,current=org();catalog=null;$('sponsorStatus').textContent='Načítám sponzory HMS…';loadPads();try{const data=await fetchSponsorCatalog(current);if(version!==sponsorVersion||org()!==current)return;catalog=data;$('sponsorStatus').textContent=`HMS · ${data.items.length} sponzorů organizace${data.relationshipStatus==='teams-unavailable'?' · týmové vazby nejsou dostupné':''}`;}catch{if(version!==sponsorVersion)return;$('sponsorStatus').textContent='Sponzoři HMS nejsou dostupní. Uložené vlastní spoty zůstávají dostupné.';}if(version===sponsorVersion)loadPads();}
$('sponsorRefresh').onclick=loadSponsors;$('sponsorScope').onchange=()=>loadPads();
const adStore=()=>`show:ads:v1:${org()}`;
function readAds(){try{const rows=JSON.parse(localStorage.getItem(adStore())??'[]');return Array.isArray(rows)?rows.filter(a=>typeof a.id==='string'&&/^[a-f0-9-]{36}$/.test(a.id)&&typeof a.name==='string'&&a.name.trim()).slice(0,40):[];}catch{return [];}}
function saveAds(rows){localStorage.setItem(adStore(),JSON.stringify(rows));}
function setupKinds(){const previous=$('kind').value,seen=new Set();$('kind').replaceChildren(...[...cues,...effectSlots.map(([key,label])=>[key,label,'',key]),...adCues(activeAds())].filter(c=>{if(seen.has(c[3]))return false;seen.add(c[3]);return true;}).map(c=>option(c[3],c[0].startsWith('ad:')?`${c[1]} · ${c[2]}`:c[1])));if([...$('kind').options].some(o=>o.value===previous))$('kind').value=previous;}
function renderAds(){
  $('adList').replaceChildren();for(const [i,ad] of readAds().entries()){
    const row=document.createElement('div');row.className='row';const label=document.createElement('label');label.textContent=`AD ${i+1} · název sponzora`;const input=document.createElement('input');input.value=ad.name;input.maxLength=80;label.append(input);
    const current=org();input.onchange=()=>{if(org()!==current)return;try{saveAds(readAds().map(a=>a.id===ad.id?{...a,name:input.value.trim()||a.name}:a));loadPads();}catch{notice('Název reklamy nelze uložit.');}};
    const remove=document.createElement('button');remove.textContent='Odebrat';remove.onclick=async()=>{if(org()!==current)return;try{const k=profileKeys(current,null,'ad:'+ad.id)[0];saveAds(readAds().filter(a=>a.id!==ad.id));await removeStudioAsset(k);if(org()===current){renderAds();loadPads();}}catch{notice('Reklamu nelze odebrat.');}};row.append(label,remove);$('adList').append(row);
  }
}
$('addAd').onclick=()=>{const name=$('adName').value.trim();if(!name)return notice('Zadejte název sponzora.');const rows=readAds();if(rows.length>=40)return notice('Limit je 40 reklam pro organizaci.');try{saveAds([...rows,{id:crypto.randomUUID(),name:name.slice(0,80)}]);$('adName').value='';renderAds();loadPads();notice('Reklamní tlačítko přidáno. V profilech vyberte jeho AD a nahrajte zvuk.');}catch{notice('Reklamu nelze uložit.');}};
function key(){return ledgerKey(org(),gameId(),mode()==='hybrid'?'live':mode());}
function persist(){try{localStorage.setItem(key(),JSON.stringify(events));}catch{notice('Historii nelze uložit. Neobnovujte stránku během obsluhy zápasu.');}}
function restore(){try{const rows=JSON.parse(localStorage.getItem(key())??'[]');events=Array.isArray(rows)?rows.filter(e=>typeof e.id==='string'&&typeof e.text==='string'&&['New','Playing','Done','Skipped'].includes(e.status)).map(e=>({...e,status:e.status==='Playing'?'New':e.status})):[];}catch{events=[];}}
function reset(){setColorEditing(false);generation++;padVersion++;sponsorVersion++;$('pads').replaceChildren();$('adPads').replaceChildren();$('adCount').textContent='0';clearTimeout(timer);controller?.abort();audio.stop();activeAnnouncement=null;centralMedia=null;mappingVersion++;assets.clear();liveReady=false;lastRead=0;liveSnapshot=null;events=[];render();}
function connection(message,state='error'){$('connection').textContent=message;$('connection').dataset.state=state;}
function render(){
  $('events').replaceChildren();const visible=events.filter(e=>!e.withdrawn).slice(-Number($('count').value)).reverse();
  if(!visible.length){const p=document.createElement('p');p.className='empty';p.textContent=mode()==='test'?'Přidejte první testovací událost.':'Zatím žádné ověřené události.';$('events').append(p);}
  for(const e of visible){
    if(e.status==='Playing'&&(!activeAnnouncement||activeAnnouncement.id!==e.id||activeAnnouncement.revision!==signature(e)))e.status='New';
    const card=document.createElement('article');card.className='event';card.dataset.status=e.status;card.dataset.type=e.type;
    const meta=document.createElement('div');meta.className='event-meta';
    const type=document.createElement('span');type.className='event-type';type.textContent=`${({goal:'● GÓL',penalty:'● TREST',final:'VÝSLEDEK',stars:'★ HVĚZDY'})[e.type]??e.type.toUpperCase()} · ${e.period?`${e.period}. tř. `:''}${e.clock??'—'}${e.edited?' · OPRAVENO':''}`;
    const state=document.createElement('strong');state.textContent=e.status;meta.append(type,state);
    const text=document.createElement('p');text.textContent=e.text;
    const controls=document.createElement('div');controls.className='row';
    const play=document.createElement('button');play.className='play';play.textContent=e.status==='Done'?'↻ Znovu TTS':'▶ Play TTS';
    play.disabled=e.status==='Playing'||remote()&&(!liveReady||Date.now()-lastRead>staleMs());play.onclick=()=>speakEvent(e);
    const skip=document.createElement('button');skip.textContent='Přeskočit';skip.disabled=e.status==='Skipped';skip.onclick=()=>{if(e.status==='Playing')audio.cancel();e.status='Skipped';persist();render();};controls.append(play,skip);
    if(e.status==='Playing'){const retry=document.createElement('button');retry.textContent='↻ Restart';retry.onclick=()=>speakEvent(e);controls.append(retry);}card.append(meta,text,controls);$('events').append(card);
  }
}
function voice(){return synth?.getVoices().find(v=>v.voiceURI===$('voice').value);}
function speakEvent(e){
  if(!allowPlayback())return;
  if(remote()&&(!liveReady||Date.now()-lastRead>staleMs()))return notice('LIVE data nejsou aktuální. Nejdříve je obnovte.');
  const v=voice();if(!v&&!audio.announcer)return notice('V zařízení není dostupný český hlas. Doplňte jej v nastavení systému a obnovte stránku.');
  audio.cancel(audio.duckEnabled);const revision=signature(e),run=generation,id=e.id;activeAnnouncement={id,revision};finishAnnouncement(events,id,revision,'Playing');persist();render();
  try{applyPronunciations();audio.sequence(announcementPlan(e,$('hype').value,arenaTeams(),readTemplates()),v,status=>{if(run!==generation)return;finishAnnouncement(events,id,revision,status);activeAnnouncement=null;persist();render();},{id:'event:'+id,resolveSlot:slot=>resolveEffect(slot,e.side)});}catch(error){finishAnnouncement(events,id,revision,'New');activeAnnouncement=null;persist();render();notice(error.message);}
}
function voices(){const previous=readLocal(`show:voice:v1:${org()}`,{}).voice||$('voice').value;const list=(synth?.getVoices()??[]).filter(v=>/^cs(?:-|$)/i.test(v.lang));$('voice').replaceChildren(...list.map(v=>option(v.voiceURI,`${v.name}${v.localService?' · zařízení':' · online'}`)));if(list.some(v=>v.voiceURI===previous))$('voice').value=previous;$('voiceInfo').textContent=list.length?'České hlasy dostupné v tomto zařízení.':'Český hlas není dostupný. Nainstalujte českou řeč v systému. Ostatní zvukové povely fungují samostatně.';}
voices();synth?.addEventListener('voiceschanged',voices);
async function get(url,signal){const r=await fetch(url,{signal:signal??AbortSignal.timeout(15000),cache:'no-store'});const data=await r.json();if(!r.ok)throw new Error(data.error||'Data nejsou dostupná.');return data;}
async function browse(){
  if(!remote()||!orgs.some(o=>o.code===org()))return;const version=++browseVersion,current=org();$('browse').disabled=true;$('next').disabled=true;$('previous').disabled=true;
  try{const data=await get('/api/studio?'+new URLSearchParams({org:current,filter:$('filter').value,offset,section:'games'}));if(version!==browseVersion||current!==org())return;
    $('game').replaceChildren(option('','Vyberte zápas'),...data.items.map(g=>option(g.gameId,`${g.playedOn??g.date??''} · ${g.home?.name??'?'} × ${g.away?.name??'?'} · ${g.status??''}`)));
    if(remote()&&validGame(selected?.id)){if(![...$('game').options].some(o=>o.value===selected.id))$('game').append(option(selected.id,selected.home&&selected.away?`${selected.home.name} × ${selected.away.name}`:'Vybraný zápas · mimo zobrazené období'));$('game').value=selected.id;}
    $('schedule').textContent=data.source==='HMS'?'Seznam z HMS · Europe/Prague':data.source==='imported-snapshot'?'Pouze uložené importy. Dnešní a plánované zápasy mohou chybět.':'Zdroj seznamu není potvrzen.';
    $('next').disabled=!data.hasMore;$('previous').disabled=offset===0;
  }catch(error){if(version===browseVersion){$('schedule').textContent=error.message+' Ruční test je dostupný.';$('game').replaceChildren(option('','Seznam není dostupný'));if(remote()&&validGame(selected?.id)){$('game').append(option(selected.id,'Vybraný zápas · seznam není dostupný'));$('game').value=selected.id;}}}finally{if(version===browseVersion)$('browse').disabled=false;}
}
async function poll(run=generation){
  if(run!==generation||pollInFlight===run)return;clearTimeout(timer);if(!remote()||!selected)return;pollInFlight=run;
  const current=selected.id,currentOrg=org(),requestController=new AbortController();controller=requestController;const timeout=setTimeout(()=>requestController.abort(),15000);
  try{const data=await get('/api/broadcast?'+new URLSearchParams({org:currentOrg,gameId:current,live:'1'}),requestController.signal);if(run!==generation)return;
    if(data.org!==currentOrg||data.gameId?.toLowerCase()!==current.toLowerCase()||data.schemaVersion!==1)throw new Error('Odpověď neodpovídá vybrané organizaci a zápasu.');
    selected={id:current,home:data.home,away:data.away};liveSnapshot=data;$('match').textContent=`${data.home.name} × ${data.away.name}`;
    rememberSelection();renderHype();
    const feed=data.showControl;if(mode()==='live'&&(!feed||!Array.isArray(feed.events)||!feed.types?.length))throw new Error('LIVE kolekce událostí nejsou dostupné. Lze použít ruční test.');
    if(events.some(e=>e.status==='Playing'&&feed?.types.includes(e.type)&&!feed.events.some(n=>n.id===e.id&&signature(n)===signature(e))))audio.cancel();
    events=reconcile(events,feed?.events??[],feed?.types??[]);persist();liveReady=true;lastRead=Date.now();
    connection(`LIVE HMS · načteno ${new Date().toLocaleTimeString('cs-CZ')} · ${(feed?.types??[]).filter(t=>['goal','penalty'].includes(t)||feed?.events.some(e=>e.type===t)).map(t=>({goal:'góly',penalty:'tresty',final:'výsledek',stars:'hvězdy'})[t]).join(', ')}${feed?.omitted?` · ${feed.omitted} neověřených eventů vynecháno`:''}`,'live');
    if(mode()==='hybrid')connection(`HYBRID · ${data.match?.lineupAvailable?'sestava dostupná':'sestava není dostupná'} · ${feed?.types?.length?'události načteny':'události nejsou dostupné'} · čas pouze z potvrzené události`,'live');
    render();
    await loadCentralMedia();if(run===generation)await loadPads();
  }catch(error){if(run!==generation)return;liveReady=false;if(activeAnnouncement)audio.cancel();connection(`LIVE nedostupné · ${error.message}`);}finally{clearTimeout(timeout);if(pollInFlight===run)pollInFlight=null;if(run===generation){render();clearTimeout(timer);timer=setTimeout(()=>poll(run),pollMs());}}
}
async function choose(){
  reset();loadArena();const run=generation;if(mode()==='manual'){selected={id:arenaSession.id,home:{id:arenaSession.id+'-home',...arenaSession.home},away:{id:arenaSession.id+'-away',...arenaSession.away}};$('match').textContent=(selected.home.name||'Domácí')+' × '+(selected.away.name||'Hosté');connection('ARENA MANUAL · bez připojení k HMS','test');}
  else if(mode()==='test'){selected={id:'manual',home:{id:'test-home',name:'Test domácí'},away:{id:'test-away',name:'Test hosté'}};$('match').textContent='RUČNÍ TEST · žádná živá data';connection('TEST · ruční eventy, bez připojení k HMS','test');}
  else{selected=$('game').value?{id:$('game').value}:null;$('match').textContent='Vyberte zápas';connection(selected?'Načítám ověřené LIVE události…':'LIVE zatím není připojeno.');}
  selectionDetails.open=remote()&&!selected;syncArena();$('game').disabled=!remote();$('browse').disabled=!remote();$('arenaSetup').open=mode()==='manual'&&(!arenaSession.home?.name||!arenaSession.away?.name);
  rememberSelection();loadVoice();loadTemplateFields();loadAnnouncerSettings();$('testTools').hidden=mode()!=='test';restore();render();renderAds();if(mode()!=='manual')loadSponsors();else{catalog=null;$('sponsorStatus').textContent='Ruční režim · uložené vlastní spoty';}await loadCentralMedia();if(run!==generation)return;await loadPads();if(selected&&remote())poll(run);
}
const cueTeam=cue=>cue[3].startsWith('ad:')?null:cue[2]==='HOME'?team('home'):cue[2]==='AWAY'?team('away'):null;
async function resolveAsset(cue,currentOrg){const mapped=resolveMedia(centralMedia?.config,centralMedia?.assets??[],{org:currentOrg,gameId:selected?.id,homeId:team('home'),awayId:team('away'),cue:cue[3],side:cue[2]==='AWAY'?'away':cue[2]==='BOTH'?'both':'home'});if(mapped){if(!mapped.asset)return {missing:true,key:'central',name:'Přiřazený soubor chybí'};return {key:'central',sourceLabel:({game:'Zápas',team:'Tým',default:'Organizace',sponsor:'Sponzor'})[mapped.source],url:mediaAssetUrl(mapped.asset),...(mapped.asset.source==='tts'?{load:signal=>aiClient.fetchAsset({url:mediaAssetUrl(mapped.asset)},signal),voiceId:mapped.asset.voiceId,modelId:mapped.asset.modelId}:{}),name:mapped.asset.title,binding:mapped.binding};}for(const k of profileKeys(currentOrg,cueTeam(cue),cue[3])){const value=await loadStudioAsset(k);if(value?.blob instanceof Blob)return {...value,key:k};}return null;}
async function loadPads(){
  const version=++padVersion,current=org(),activeCues=[...cues,...adCues(activeAds())];setupKinds();
  const buttons=[];
  for(const cue of activeCues){const b=document.createElement('button');b.className='pad';b.dataset.cue=cue[0];b.dataset.playId=cue[0];b.dataset.kind=cue[3];setPadColor(b,cue[0],cue[3]);const title=document.createElement('strong');title.textContent=cue[3].startsWith('ad:')?cue[2]:cue[1];const side=document.createElement('span');side.textContent=cue[3].startsWith('ad:')?cue[1]:cue[2];const hint=document.createElement('small');b.append(title,side,hint);b.disabled=true;b.onclick=()=>colorEditing?openPadEditor(b):playCue(cue);buttons.push(b);}
  try{const values=await Promise.all(activeCues.map(c=>resolveAsset(c,current)));if(version!==padVersion||current!==org())return;assets.clear();values.forEach((asset,i)=>{assets.set(activeCues[i][0],asset);const b=buttons[i];b.dataset.available=String(!!asset&&!asset.missing);b.disabled=!colorEditing&&b.dataset.available!=='true';b.lastChild.textContent=asset?`${asset.sourceLabel??(asset.key.includes(':team:')?'Tým':asset.key.includes(':organization:')?'Organizace':'Výchozí')} · ${asset.name}`:'Nenastaveno · přiřaďte v Media Mapping';});const edited=editingPad?.id;$('colorTools').after($('padEditor'));$('pads').replaceChildren(...buttons.filter((_,i)=>!activeCues[i][3].startsWith('ad:')));$('adPads').replaceChildren(...buttons.filter((_,i)=>activeCues[i][3].startsWith('ad:')));$('adCount').textContent=String(activeCues.length-cues.length);if(edited&&colorEditing){const tile=buttons.find(b=>b.dataset.cue===edited);if(tile)openPadEditor(tile,false);else closePadEditor();}}catch{if(version===padVersion)notice('Úložiště zvuků není dostupné v tomto prohlížeči.');}
  syncActivePads();refreshColorLinks();updateAssetLabel();
}
async function playCue(cue){if(!allowPlayback())return;const asset=assets.get(cue[0]);if(!asset||asset.missing)return;try{await audio.play(asset.load??asset.blob??asset.url,cueChannel(cue[3]),{loop:asset.binding?.loop??['pregame','ingame'].includes(cue[3]),gain:asset.binding?.volume??1,label:cue[1]+' '+cue[2],id:cue[0]});}catch(error){if(error.name==='AbortError')return;if(error.code==='access'){$('announcerPanel').open=true;notice(error.message);return;}notice('Zvuk se nepodařilo spustit. Ověřte formát souboru a jeho dostupnost.');}}
function editKey(){const p=$('profile').value,kind=$('kind').value;if(kind.startsWith('ad:'))return profileKeys(org(),null,kind)[0];if(p.startsWith('team-')){const id=team(p.slice(5));if(!id)throw new Error('Nejdříve načtěte zápas nebo zvolte ruční test.');return profileKeys(org(),id,kind)[0];}return `show:v1:${org()}:${p}:${kind}`;}
async function updateAssetLabel(){let k;try{k=editKey();const data=await loadStudioAsset(k);if(k===editKey())$('asset').textContent=data?`V profilu: ${data.name}`:'Profil je prázdný. Použije se organizace nebo výchozí zvuk.';}catch(error){$('asset').textContent=error.message;}}
$('upload').onchange=async()=>{const file=$('upload').files[0];if(!file)return;if(file.size>30*1024*1024||!(/\.(mp3|wav|ogg|m4a|aac|flac|webm)$/i.test(file.name)||file.type.startsWith('audio/')))return notice('Vyberte audio soubor do 30 MB.');try{await saveStudioAsset(editKey(),{blob:file,name:file.name});notice('Zvuk uložen do profilu v tomto prohlížeči.');await loadPads();}catch(error){notice('Zvuk nelze uložit. '+error.message);}finally{$('upload').value='';}};
$('clear').onclick=async()=>{try{await removeStudioAsset(editKey());await loadPads();}catch(error){notice(error.message);}};
$('profile').onchange=updateAssetLabel;$('kind').onchange=()=>{updateAssetLabel();$('padColor').value=readColors()[$('kind').value]??'#20314a';};
$('stop').onclick=()=>{audio.stop();render();notice('Všechny zvuky a hlasatel zastaveny.');};
$('pause').onclick=()=>{audio.pause();notice('Zvuk i hlasatel pozastaveny.');};$('resume').onclick=()=>{if(!allowPlayback())return;return audio.resume().then(()=>notice('Přehrávání obnoveno.')).catch(()=>notice('Zvuk nelze obnovit. Zkuste povel znovu.'));};
$('voiceTest').onclick=()=>{if(!allowPlayback())return;const v=voice();if(!v&&!audio.announcer)return notice('Český hlas není dostupný.');try{audio.speak('Vítejte na dnešním utkání. Hlasatel je připraven.',v,()=>{});}catch(error){notice(error.message);}};
$('mode').onchange=()=>{choose();if(remote())browse();};$('game').onchange=choose;$('refresh').onclick=()=>{if(!remote())loadCentralMedia().then(()=>loadPads());else choose();};
$('org').onchange=()=>{browseVersion++;reset();selected=null;$('game').replaceChildren(option('','Vyberte zápas'));offset=0;restoreSelection();choose();browse();};
$('filter').onchange=()=>{offset=0;browse();};$('browse').onclick=()=>browse();$('previous').onclick=()=>{offset=Math.max(0,offset-20);browse();};$('next').onclick=()=>{offset+=20;browse();};$('count').onchange=render;
function testEvent(edit=false,duplicate=false){if(mode()!=='test')return;const value=$('testText').value.trim();if(!value)return;const old=events.filter(e=>!e.withdrawn).at(-1);if((edit||duplicate)&&!old)return notice('Nejdříve přidejte testovací událost.');const incoming=events.map(e=>({...e}));if(edit){const i=incoming.findIndex(e=>e.id===old.id);incoming[i]={...old,text:value};if(old.status==='Playing')audio.cancel();}else if(!duplicate)incoming.push({id:'test:'+crypto.randomUUID(),type:$('testType').value,side:'home',period:null,clock:null,text:value});events=reconcile(events,incoming,[]);persist();render();notice(duplicate?'Stejné ID přijato znovu · žádný nový event.':edit?'Oprava přijata pod stejným ID.':'Testovací event přidán.');}
$('addTest').onclick=()=>testEvent();$('editTest').onclick=()=>testEvent(true);$('duplicateTest').onclick=()=>testEvent(false,true);


function allowPlayback(){if(!colorEditing)return true;notice('Nejdříve ukončete režim Upravit tlačítka.');return false;}
const colorsKey=()=>`show:colors:v2:${org()}`;
function readColors(){const value=readLocal(colorsKey(),{});return value&&typeof value==='object'&&!Array.isArray(value)?value:{};}
function padColor(id,kind){return resolveButtonColor(centralMedia?.config,readColors(),{org:org(),id,kind});}
function setPadColor(button,id,kind){const result=padColor(id,kind);button.style.setProperty('--pad-color',result.color);button.dataset.colorSource=result.source;}
function refreshPadColors(){for(const b of document.querySelectorAll('.pad'))setPadColor(b,b.dataset.cue,b.dataset.kind);if(editingPad)showPadColorSource();}
function refreshColorLinks(){const query=new URLSearchParams({org:org()});$('organizationColors').href='/media-mapping?'+query+'#buttonColors';}
function closePadEditor(){const panel=$('padEditor');panel.hidden=true;$('colorTools').after(panel);editingPad=null;}
function setColorEditing(value){colorEditing=value;$('inheritAllColors').hidden=!value;$('editColors').setAttribute('aria-pressed',String(value));$('editColors').textContent=value?'Hotovo · tlačítka':'Upravit tlačítka';$('colorMode').textContent=value?'Lokální úpravy tohoto zařízení · kliknutí na zvukové tlačítko nyní upravuje barvu a nepřehrává zvuk.':'Místní barvy tohoto zařízení mají přednost před zveřejněnými barvami organizace.';document.querySelector('[aria-label="Zvukové povely"]').classList.toggle('editing-colors',value);if(!value)closePadEditor();for(const b of document.querySelectorAll('.pad'))b.disabled=!value&&b.dataset.available!=='true';}
function showPadColorSource(){if(!editingPad)return;const value=padColor(editingPad.id,editingPad.kind);$('editPadColor').value=value.color;$('padColorSource').textContent=({local:'Vlastní barva tohoto tlačítka na tomto zařízení.',legacy:'Zachovaná lokální barva celého povelu z Arena V2.',organization:'Zveřejněná výchozí barva organizace.',default:'Výchozí vzhled aplikace · organizace barvu nezveřejnila.'})[value.source];}
function openPadEditor(button,focus=true){editingPad={id:button.dataset.cue,kind:button.dataset.kind};$('editingPadName').textContent=button.querySelector('strong').textContent+' · '+button.querySelector('span').textContent;const siblings=[...button.parentElement.querySelectorAll(':scope > .pad')],index=siblings.indexOf(button);(index%2===0&&siblings[index+1]?siblings[index+1]:button).after($('padEditor'));$('padEditor').hidden=false;showPadColorSource();const central=editingPad.id.startsWith('ad:')?null:'/media-mapping?'+new URLSearchParams({org:org(),button:editingPad.id})+'#buttonColors';$('editCentralColor').hidden=!central;if(central)$('editCentralColor').href=central;if(focus)$('editPadColor').focus();}
$('editColors').onclick=()=>setColorEditing(!colorEditing);
$('closePadEditor').onclick=closePadEditor;
$('editPadColor').oninput=()=>{if(!colorEditing||!editingPad)return;const colors=readColors();colors[editingPad.id]=$('editPadColor').value;writeLocal(colorsKey(),colors);refreshPadColors();};
$('inheritPadColor').onclick=()=>{if(!editingPad)return;const colors=readColors();colors[editingPad.id]=null;writeLocal(colorsKey(),colors);refreshPadColors();};
$('inheritAllColors').onclick=()=>{writeLocal(colorsKey(),{});refreshPadColors();notice('Toto zařízení používá zveřejněné barvy organizace.');};
$('padColor').oninput=()=>{const colors=readColors();colors[$('kind').value]=$('padColor').value;writeLocal(colorsKey(),colors);refreshPadColors();};
$('resetColor').onclick=()=>{const colors=readColors(),kind=$('kind').value;delete colors[kind];for(const [id,,,cue] of cues)if(cue===kind)delete colors[id];writeLocal(colorsKey(),colors);$('padColor').value='#20314a';refreshPadColors();};
async function resolveEffect(slot,side=null){return resolveAsset([slot,slot,side==='away'?'AWAY':side==='home'?'HOME':'BOTH',slot],org());}
function speakManual(event,id='manual'){
  if(!allowPlayback())return;
  const v=voice();if(!v&&!audio.announcer)return notice('Český hlas není dostupný. Vyberte jej v nastavení hlasatele.');
  applyPronunciations();try{audio.sequence(announcementPlan(event,$('hype').value,arenaTeams(),readTemplates()),v,status=>notice(status==='Done'?'Hlášení dokončeno.':'Hlášení přerušeno.'),{id,resolveSlot:slot=>resolveEffect(slot,event.side)});}catch(error){notice(error.message);}
}
for(const [id,label,text] of quickAnnouncements){const button=document.createElement('button');button.textContent=label;button.dataset.playId='quick:'+id;button.onclick=()=>{if(!allowPlayback())return;const v=voice();if(!v&&!audio.announcer)return notice('Český hlas není dostupný.');applyPronunciations();audio.sequence([{slot:'attention-chime'},{text,quickSlot:'quick:'+id}],v,()=>{},{id:'quick:'+id,resolveSlot:slot=>resolveEffect(slot)});};$('quickPads').append(button);}
const custom=document.createElement('button');custom.textContent='Vlastní text ↓';custom.onclick=()=>$('customText').focus();$('quickPads').append(custom);
$('sayCustom').dataset.playId='custom';$('sayCustom').onclick=()=>{const text=$('customText').value.trim();if(text)speakManual({type:'other',text},'custom');else notice('Zadejte text hlášení.');};
function renderHype(){const value=$('hype').value;for(const b of document.querySelectorAll('[data-hype]')){b.setAttribute('aria-pressed',String(b.dataset.hype===value));b.disabled=!selected;}const name=arenaTeams()[value]?.name||(value==='home'?'Domácí':'Hosté');$('hypeTeam').textContent=value==='neutral'?'NEUTRAL · oba týmy stejně':'Favorizovaný tým: '+name;}
$('hype').onchange=()=>{writeLocal(hypeKey(),$('hype').value);renderHype();};
for(const b of document.querySelectorAll('[data-hype]'))b.onclick=()=>{$('hype').value=b.dataset.hype;$('hype').onchange();};
$('saveTeams').onclick=()=>{if(!['manual','hybrid'].includes(mode()))return;for(const side of ['home','away'])arenaSession[side]={name:$(side+'Name').value.trim(),shortName:$(side+'Short').value.trim(),pronunciation:$(side+'Pronunciation').value.trim()};writeLocal(arenaKey(),arenaSession);if(mode()==='manual'){$('match').textContent=(arenaSession.home.name||'Domácí')+' × '+(arenaSession.away.name||'Hosté');selected.home={id:arenaSession.id+'-home',...arenaSession.home};selected.away={id:arenaSession.id+'-away',...arenaSession.away};}applyPronunciations();renderHype();notice('Nastavení týmů uloženo pro toto ruční utkání.');};
$('newArena').onclick=()=>{if(mode()!=='manual')return;audio.stop();arenaSession={id:'arena-'+crypto.randomUUID(),home:{name:''},away:{name:''}};writeLocal(arenaKey(),arenaSession);choose();};
function manualFields(){$('goalFields').hidden=$('manualType').value!=='goal';$('penaltyFields').hidden=$('manualType').value!=='penalty';}
function freshSnapshot(){return remote()&&liveReady&&Date.now()-lastRead<=staleMs()?liveSnapshot:null;}
function rosterSuggestions(){const roster=freshSnapshot()?.match?.roster??[];$('rosterSuggestions').replaceChildren(...roster.filter(p=>p.side===$('manualSide').value).map(p=>option(p.name,(p.number??'')+' '+p.name)));}
function openManual(type){
  $('manualForm').reset();$('manualType').value=type;manualFields();
  const snapshot=freshSnapshot(),latest=snapshot?.showControl?.events?.filter(e=>e.type===type).at(-1);
  $('manualSource').textContent=snapshot?'Předvyplněno z poslední potvrzené události HMS. Před ohlášením zkontrolujte čas a údaje.':'Ruční zadání · HMS údaje nejsou dostupné nebo jsou zastaralé.';
  if(latest){$('manualSide').value=latest.side??'home';$('manualClock').value=latest.clock??'';if(type==='goal'&&latest.goal){const g=latest.goal;$('manualNumber').value=g.scorer?.number??'';$('manualName').value=g.scorer?.name??'';$('assist1').value=g.assists?.[0]?.name??'';$('assist2').value=g.assists?.[1]?.name??'';$('scoreHome').value=g.score?.home??'';$('scoreAway').value=g.score?.away??'';}}
  rosterSuggestions();$('manualAnnouncement').open=true;$('manualAnnouncement').scrollIntoView({behavior:'smooth',block:'start'});
}
$('openGoal').onclick=()=>openManual('goal');$('openPenalty').onclick=()=>openManual('penalty');$('manualType').onchange=manualFields;$('manualSide').onchange=rosterSuggestions;
$('manualName').onchange=()=>{const p=freshSnapshot()?.match?.roster?.find(p=>p.side===$('manualSide').value&&p.name===$('manualName').value);if(p)$('manualNumber').value=p.number??'';};
$('manualForm').onsubmit=event=>{
  event.preventDefault();const side=$('manualSide').value,teams=arenaTeams(),teamName=teams[side]?.name|| (side==='home'?'domácích':'hostů');
  try{if($('manualType').value==='goal'){
    const goal=normalizeGoal({side,team:teamName,clock:$('manualClock').value,scorer:{number:$('manualNumber').value,name:$('manualName').value},assists:[$('assist1').value,$('assist2').value].map(name=>({name})),score:{home:$('scoreHome').value,away:$('scoreAway').value}});
    if(!goal.scorer.name&&goal.scorer.number===null)return notice('Doplňte číslo nebo jméno střelce.');
    speakManual({type:'goal',side,goal},'manual-goal');
  }else speakManual({type:'penalty',side,text:manualPenalty({team:teamName,clock:$('manualClock').value,number:$('manualNumber').value,name:$('manualName').value,minutes:$('penaltyMinutes').value,reason:$('penaltyReason').value})},'manual-penalty');}catch(error){notice(error.message);}
};


const templateKey=()=>`show:templates:v2:${org()}`;
function readTemplates(){return goalTemplates(readLocal(templateKey(),null));}
function loadTemplateFields(){const style=readTemplates()[$('templateMode').value][$('templatePart').value||'time'];$('templateRate').value=style.rate;$('templatePitch').value=style.pitch;$('templatePause').value=style.pauseMs;updateSliderValues();}
$('templatePart').replaceChildren(...templateParts.map(([key,label])=>option(key,label)));
$('templateMode').onchange=loadTemplateFields;$('templatePart').onchange=loadTemplateFields;
for(const id of ['templateRate','templatePitch','templatePause'])$(id).oninput=()=>{const templates=readTemplates();templates[$('templateMode').value][$('templatePart').value]={rate:Number($('templateRate').value),pitch:Number($('templatePitch').value),pauseMs:Number($('templatePause').value)};writeLocal(templateKey(),templates);};
$('templateReset').onclick=()=>{writeLocal(templateKey(),null);loadTemplateFields();};
function testGoal(style){if(!allowPlayback())return;const v=voice();if(!v&&!audio.announcer)return notice('Český hlas není dostupný.');const goal={side:'home',team:arenaTeams().home?.name||'domácích',clock:'14:16',scorer:{number:10,name:'Milan Nový'}};applyPronunciations();audio.sequence(announcementPlan({type:'goal',goal},style==='hype'?'home':'neutral',arenaTeams(),readTemplates()),v,()=>{},{resolveSlot:slot=>resolveEffect(slot,'home')});}
$('templateTest').onclick=()=>testGoal($('templateMode').value);
$('testNeutralGoal').onclick=()=>testGoal('neutral');$('testHypeGoal').onclick=()=>testGoal('hype');


let announcerOrg=null,lastAiStats=null;
const voiceChain=new VoiceChain(),aiClient=new AnnouncerClient({org,settings:currentAnnouncerSettings,onStats:stats=>{lastAiStats={...lastAiStats,...stats};if(stats.usage)renderAiUsage(stats.usage);renderAiLatency();}});
audio.voiceFactory=blob=>voiceChain.create(blob,{normalize:$('normalizeVoice').checked});audio.unlockAI=()=>voiceChain.unlock();audio.onMetrics=()=>renderAiLatency();
function currentAnnouncerSettings(){try{return announcerConfig(centralMedia?.config?.announcer);}catch{return announcerConfig();}}
const localAnnouncerKey=()=>`show:announcer:v1:${org()}`;
function applyAnnouncer(){const settings=currentAnnouncerSettings();audio.aiGain=Number($('aiGain').value)/100;audio.announcer=$('announcerProvider').value==='elevenlabs'?(text,style,signal,prepared)=>{if(!settings.enabled)throw new Error('ElevenLabs není pro tuto organizaci aktivní.');return aiClient.speech(text,style,signal,prepared,settings);}:null;audio.levels();updateAnnouncerStatus();}
function loadAnnouncerSettings(){if(announcerOrg!==org()){aiClient.reset();announcerOrg=org();lastAiStats=null;$('announcerCode').value='';$('announcerUsage').textContent='';$('announcerLatency').textContent='';}const settings=currentAnnouncerSettings(),saved=readLocal(localAnnouncerKey(),{});$('announcerProvider').value=settings.enabled&&['system','elevenlabs'].includes(saved.provider??settings.defaultProvider)?saved.provider??settings.defaultProvider:'system';$('announcerProvider').querySelector('[value=elevenlabs]').disabled=!settings.enabled;$('aiGain').value=Number.isFinite(saved.gain)&&saved.gain>=0&&saved.gain<=2?saved.gain*100:100;$('normalizeVoice').checked=saved.normalize!==false;applyAnnouncer();updateSliderValues();if($('announcerProvider').value==='elevenlabs'&&!aiClient.authorized)aiClient.access().then(updateAnnouncerStatus).catch(()=>updateAnnouncerStatus());}
function saveAnnouncerSettings(){writeLocal(localAnnouncerKey(),{provider:$('announcerProvider').value,gain:Number($('aiGain').value)/100,normalize:$('normalizeVoice').checked});applyAnnouncer();}
function updateAnnouncerStatus(){const ai=$('announcerProvider').value==='elevenlabs',settings=currentAnnouncerSettings();$('aiAccess').hidden=!ai||aiClient.authorized;$('aiLevels').hidden=!ai;$('announcerStatus').textContent=ai?`ElevenLabs · ${settings.voiceId===janVoice?'Jan – Bright and Gentle':'hlas organizace'} · ${settings.modelId} · ${aiClient.authorized?'obsluha odemčena':'odemkněte obsluhu'}`:settings.enabled?'System Announcer · bezplatná záložní varianta.':'System Announcer · AI hlasatel této organizace není aktivován.';}
function renderAiUsage(u){$('announcerUsage').textContent=`Dnes: ${u.generations} pokusů, ${u.reservedCharacters}/${u.dailyCharacterLimit} znaků rezervováno (včetně přerušených požadavků). Potvrzené kredity: ${u.chargedCredits}. Neověřená účtování: ${u.unknownCharges}. Cache: ${u.cacheHits} server / ${aiClient.deviceHits} zařízení.`+(u.estimatedCost===null?' Orientační cenu může nastavit správce.':' Orientační cena podle sazby správce: '+u.estimatedCost.toFixed(2)+'; nejde o fakturu.');}
function renderAiLatency(){const s=lastAiStats??{};$('announcerLatency').textContent=(audio.firstSpeechMs!==null&&audio.firstSpeechMs!==undefined?'Kliknutí → start řeči: '+audio.firstSpeechMs+' ms. ':'')+(s.cache?'Cache: '+({device:'zařízení',hit:'server',miss:'nová generace'})[s.cache]+'. ':'')+(Number.isFinite(s.serverMs)?'Server: '+s.serverMs+' ms.':'');}
$('announcerProvider').onchange=()=>{audio.stop();saveAnnouncerSettings();if($('announcerProvider').value==='elevenlabs')aiClient.access().then(updateAnnouncerStatus).catch(e=>{$('announcerError').textContent=e.message;});};
$('aiGain').oninput=saveAnnouncerSettings;$('normalizeVoice').onchange=saveAnnouncerSettings;
$('unlockAnnouncer').onclick=async()=>{const code=$('announcerCode').value;$('announcerCode').value='';try{await aiClient.unlock(code);updateAnnouncerStatus();$('announcerError').textContent='';}catch(e){$('announcerError').textContent=e.message;}};
$('fallbackSystem').onclick=()=>{audio.stop();$('announcerProvider').value='system';saveAnnouncerSettings();notice('System Announcer je vybraný. Hlášení se samo znovu nepřehrává.');};
$('refreshAnnouncerUsage').onclick=async()=>{try{renderAiUsage(await(await aiClient.request('usage')).json());}catch(e){$('announcerUsage').textContent=e.message;}};

function updateSliderValues(){for(const input of document.querySelectorAll('input[type="range"]')){const value=Number(input.value),unit=['rate','pitch','templateRate','templatePitch'].includes(input.id)?'×':['speechPause','templatePause'].includes(input.id)?' ms':' %';let output=document.getElementById(input.id+'Value');if(!output){output=document.createElement('output');output.id=input.id+'Value';output.setAttribute('for',input.id);input.before(output);}const text=new Intl.NumberFormat('cs-CZ',{maximumFractionDigits:2}).format(value)+unit;output.value=text;input.setAttribute('aria-valuetext',text);}}
for(const input of document.querySelectorAll('input[type="range"]'))input.addEventListener('input',updateSliderValues);
updateSliderValues();
window.addEventListener('pagehide',()=>{clearTimeout(timer);controller?.abort();audio.stop();});
async function init(){try{const data=await get('/api/studio?catalog=1');orgs=data.organizations;if(!orgs?.length)throw new Error('Žádná připojená organizace.');$('org').replaceChildren(...orgs.map(o=>option(o.code,o.name)));let storedOrg;try{storedOrg=localStorage.getItem('show:last-org:v1');}catch{}const requested=new URLSearchParams(location.search).get('org')??storedOrg;if(requested&&!orgs.some(o=>o.code===requested))throw new Error('Požadovaná organizace není dostupná.');if(requested)$('org').value=requested;$('org').disabled=false;restoreSelection();const requestedMode=new URLSearchParams(location.search).get('mode');if(['live','hybrid','manual','test'].includes(requestedMode))$('mode').value=requestedMode;const requestedGame=new URLSearchParams(location.search).get('gameId');if(validGame(requestedGame)&&!['manual','test'].includes(requestedMode)){$('mode').value=requestedMode==='hybrid'?'hybrid':'live';if(![...$('game').options].some(o=>o.value===requestedGame))$('game').append(option(requestedGame,'Vybraný zápas z rozcestníku'));$('game').value=requestedGame;}await choose();browse();}catch(error){$('org').replaceChildren(option('LOCAL-TEST','Lokální test · bez organizace'));$('mode').value='manual';$('org').disabled=false;await choose();notice('Katalog organizací není dostupný. '+error.message);}}
init();
