import {mountWidget} from '/widgets/renderers.js';
const manifest=await(await fetch('/_acceptance/profiles.json')).json();
const list=document.querySelector('#profiles');for(const p of manifest.filter(p=>!p.private)){const a=document.createElement('a');a.href=p.url;a.textContent=`${p.org.toUpperCase()} · ${p.name} — ${p.scenario}`;list.append(a);}
const select=document.querySelector('#player');for(const p of manifest.filter(p=>p.org==='phm'&&!p.private)){select.add(new Option(p.name,p.playerId));}
document.querySelector('#context').onclick=()=>mountWidget(document.querySelector('#dynamic'),{widgetType:'player-profile',widgetInstanceId:'acceptance-context',playerSelection:{mode:'context'},scope:{},role:select.value.includes('0052-')?'goalie':'skater'},{org:'phm',lang:'en',pageContext:{playerId:select.value}});
