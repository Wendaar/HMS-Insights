import {mountPlayerProfile} from '/players/profile.js';
import {playerModuleIds} from '/widgets/definitions.js';
const q=new URLSearchParams(location.search),form=document.querySelector('#pilot-access'),host=document.querySelector('#pilot-profile'),status=document.querySelector('#pilot-status');
if(q.get('embed')==='1')document.body.dataset.embedded='true';
let profile,controller;const response=await fetch('/_acceptance/pilot-profiles.json',{cache:'no-store'});if(!response.ok)throw Error('Pilot directory unavailable');const players=await response.json();
for(const p of players){form.elements.player.add(new Option(p.name+' · '+p.scenario,p.playerId));const li=document.createElement('li'),a=document.createElement('a');a.textContent=p.name+' · '+p.scenario;a.href='/_acceptance/real-pilot.html?'+new URLSearchParams({playerId:p.playerId,role:p.role});li.append(a);document.querySelector('#pilot-directory').append(li);}
if(players.some(p=>p.playerId===q.get('playerId')))form.elements.player.value=q.get('playerId');
const selected=()=>players.find(p=>p.playerId===form.elements.player.value);
function close(){controller?.abort();profile?.destroy();host.replaceChildren();}
form.elements.secret.addEventListener('input',close);form.elements.player.onchange=()=>{close();document.querySelector('#pilot-case').textContent=selected().note;};
form.onsubmit=e=>{e.preventDefault();close();const p=selected(),secret=form.elements.secret.value.trim();if(!p||!secret)return;controller=new AbortController();status.textContent='Chráněný náhled PHM · profil zůstává neveřejný. Změna kódu nebo hráče zavře předchozí náhled.';document.querySelector('#pilot-case').textContent=p.note;history.replaceState(null,'','?'+new URLSearchParams({playerId:p.playerId,role:p.role,...(q.get('embed')==='1'?{embed:'1'}:{})}));profile=mountPlayerProfile(host,{org:'phm',playerId:p.playerId,lang:q.get('lang')==='en'?'en':'cs',modules:playerModuleIds,preview:true,secret,signal:controller.signal,initialScope:{range:'career',role:p.role},standalone:false});};
document.querySelector('#embed').onclick=()=>{const p=selected();document.querySelector('#pilot-embed').hidden=false;document.querySelector('#pilot-frame').src='/_acceptance/real-pilot.html?'+new URLSearchParams({playerId:p.playerId,role:p.role,embed:'1',lang:q.get('lang')??'cs'});};
