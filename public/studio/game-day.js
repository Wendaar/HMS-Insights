import {allDayFixtures,shiftCalendarDate} from './game-day-data.js';
import {officialRoles} from './game-day-officials.js';
import {drawGameDay,drawJersey,storyPages,pageCapacity,formats,fonts,designs} from './game-day-graphics.js';
import {invitationTemplates,invitationText,gameDayText,shareInvitation,downloadGraphic} from './game-day-invitation.js';
import {studioSettingsKey,studioAssetKey,loadStudioAsset,saveStudioAsset,removeStudioAsset} from './preferences.js';

export function setupGameDay({organization,language}){
 const $=id=>document.getElementById(id),panel=$('gameDayPanel'),button=$('gameDay'),workspace=document.querySelector('.workspace'),intro=document.querySelector('.intro');
 const en=()=>language()==='en',tr=(cs,eng)=>en()?eng:cs;
 const node=(tag,text,props={})=>Object.assign(document.createElement(tag),{...(text?{textContent:text}:{}),...props});
 let active=false,session=0,renderVersion=0,selectionVersion=0,uploadVersion=0,loadController,items=[],selected=null,blob=null,settings={},jerseys={},controls={},message,saveStatus,list,canvas,output,textSnapshot='',currentMode='day',manualText=null;
 let officials={enabled:true,hideEmpty:true,visible:{},overrides:{}};
 const key=()=>studioSettingsKey(organization(),'game-day'),assetKey=()=>studioAssetKey(key(),'background');
 const defaults=()=>({design:organization()==='PHM'?'pantha':'clean',font:'Hitch Grotesk',format:'9:16',base:'#0b1c32',accent:organization()==='PHM'?'#dfff3f':'#78e5b8',background:'',title:'',templates:{...invitationTemplates}});
 const report=text=>{if(message)message.textContent=text;};
 const fail=error=>{if(error.name!=='AbortError')report(error.message);};
 function action(label,fn,parent,props={}){const b=node('button',label,{type:'button',...props});b.onclick=async()=>{try{await fn();}catch(error){fail(error);}};parent.append(b);return b;}
 function field(name,label,type,value,parent){const wrapper=node('label',label),input=node('input',null,{type,value,id:'gd-'+name});wrapper.append(input);parent.append(wrapper);controls[name]=input;return input;}
 function select(name,label,values,value,parent){const wrapper=node('label',label),input=node('select',null,{id:'gd-'+name});for(const [id,text]of values)input.append(node('option',text,{value:id}));input.value=value;wrapper.append(input);parent.append(wrapper);controls[name]=input;return input;}
 function persist(){try{localStorage.setItem(key(),JSON.stringify({...settings,background:settings.background.startsWith('data:')?'':settings.background}));saveStatus.textContent=tr('Design a text se ukládají pro tuto organizaci v tomto prohlížeči.','Design and text are saved for this organization in this browser.');}catch{saveStatus.textContent=tr('Úložiště je plné. Nastavení funguje pouze do zavření stránky.','Storage is full. Settings are available for this session only.');}}
 async function restore(id){const fallback=defaults();let stored={};try{stored=JSON.parse(localStorage.getItem(key())||'{}');}catch{}
  settings={...fallback,...stored,templates:{...invitationTemplates,...stored.templates}};
  if(!designs.includes(settings.design))settings.design=fallback.design;if(!fonts.includes(settings.font))settings.font=fallback.font;if(!formats[settings.format])settings.format='9:16';
  for(const name of ['base','accent'])if(!/^#[a-f0-9]{6}$/i.test(settings[name]??''))settings[name]=fallback[name];
  for(const name of ['title','background'])if(typeof settings[name]!=='string')settings[name]=fallback[name];
  for(const lang of ['cs','en'])if(typeof settings.templates[lang]!=='string'||settings.templates[lang].length>10000)settings.templates[lang]=invitationTemplates[lang];
  const image=await loadStudioAsset(assetKey()).catch(()=>null);if(id!==session)return false;if(typeof image==='string'&&image.startsWith('data:image/'))settings.background=image;return true;
 }
 const filtered=()=>items.filter(p=>(!controls.venue.value||p.venue===controls.venue.value)&&(!controls.competition.value||p.competition===controls.competition.value));
 const pages=()=>storyPages(filtered(),Number(controls.columns.value),pageCapacity(settings.format));
 function navigation(){const all=pages(),index=Math.max(0,Math.min(Number(controls.slide.value)||0,Math.max(0,all.length-1)));controls.slide.replaceChildren(...Array.from({length:Math.max(1,all.length)},(_,i)=>node('option',tr('List ','Slide ')+(i+1)+' / '+Math.max(1,all.length),{value:String(i)})));controls.slide.value=String(index);controls.slide.disabled=currentMode==='match'||!all.length;controls.previous.disabled=controls.slide.disabled||!index;controls.next.disabled=controls.slide.disabled||index>=all.length-1;}
 const options=()=>({...settings,en:en(),mode:currentMode,organization:organization(),columns:Number(controls.columns.value),jerseys,officials});
 function resetOfficials(){officials={enabled:!!selected?.officials?.some(r=>r.people?.length),hideEmpty:true,visible:{},overrides:{}};syncOfficials();}
 function syncOfficials(){
  if(!controls.officialBox)return;
  controls.officialBox.hidden=currentMode!=='match'||!selected;
  controls.officialEnabled.checked=officials.enabled;controls.officialHideEmpty.checked=officials.hideEmpty;
  for(const role of officialRoles){
   const names=selected?.officials?.find(r=>r.id===role.id)?.people??[];
   controls['official-'+role.id].value=Object.hasOwn(officials.overrides,role.id)?officials.overrides[role.id]:names.join('\n');
   controls['official-source-'+role.id].textContent='HMS: '+(names.join(', ')||tr('Nepřiřazeno','Unassigned'));
   controls['official-visible-'+role.id].checked=officials.visible[role.id]!==false;
  }
 }
 function updateJerseys(){for(const side of ['home','away']){const color=jerseys[side]||selected?.[side]?.jerseyColor||null,mini=controls[side+'Canvas'];mini.width=100;mini.height=100;drawJersey(mini.getContext('2d'),color,0,0,100);controls[side].value=color||'#ffffff';controls[side+'Info'].textContent=jerseys[side]?tr('Vlastní barva ve Studiu','Studio override'):color?tr('Barva zápasu z HMS','HMS match jersey'):tr('HMS barvu neuvádí','Not supplied by HMS');controls[side].disabled=!selected;}}
 function enableExports(value){controls.download.disabled=!value;controls.whatsapp.disabled=!value;}
 async function draw(){const id=++renderVersion,owner=session;blob=null;enableExports(false);navigation();controls.jerseyBox.hidden=currentMode!=='match';updateJerseys();syncOfficials();
  const rows=currentMode==='match'?(selected?[selected]:[]):pages()[Number(controls.slide.value)]??[];
  const text=currentMode==='match'&&selected?invitationText(selected,{en:en(),organization:organization(),template:settings.templates[en()?'en':'cs']}):gameDayText(rows,{en:en(),organization:organization()});
  textSnapshot=manualText??text;output.value=textSnapshot;
  if(!rows.length){canvas.width=1080;canvas.height=1350;canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);controls.empty.hidden=false;return;}
  controls.empty.hidden=true;const scratch=document.createElement('canvas');try{const result=await drawGameDay(scratch,rows,options());if(owner!==session||id!==renderVersion||!active)return;canvas.width=scratch.width;canvas.height=scratch.height;canvas.getContext('2d').drawImage(scratch,0,0);blob=result;enableExports(!!blob);}catch(error){if(owner===session&&id===renderVersion)fail(error);}
 }
 function renderList(){list.replaceChildren();for(const p of filtered())action(p.time+' · '+p.home.name+' × '+p.away.name,async()=>{
  const id=++selectionVersion,owner=session;++renderVersion;blob=null;enableExports(false);report(tr('Načítám pozvánku a Team Compare…','Loading invitation and Team Compare…'));
  const r=await fetch('/api/game-day?'+new URLSearchParams({action:'preview',org:organization(),gameId:p.gameId})),data=await r.json();if(!r.ok)throw Error(data.error);if(owner!==session||id!==selectionVersion||!active)return;
  if(data.org!==organization()||String(data.gameId).toLowerCase()!==String(p.gameId).toLowerCase())throw Error(tr('Odpověď neodpovídá zápasu a organizaci.','Fixture or organization mismatch.'));
  selected=data;jerseys={};manualText=null;currentMode='match';resetOfficials();controls.mode.value='match';report(data.home.name+' × '+data.away.name);await draw();
 },list,{className:'gd-fixture'});if(!filtered().length)list.append(node('p',tr('Pro tento výběr nejsou dostupné zápasy.','No fixtures for this selection.')));}
 async function filterChanged(){++selectionVersion;manualText=null;controls.slide.value='0';if(selected&&!filtered().some(p=>p.gameId===selected.gameId)){selected=null;currentMode='day';controls.mode.value='day';}renderList();await draw();}
 async function load(){const owner=session,org=organization(),date=controls.date.value;loadController?.abort();loadController=new AbortController();const signal=loadController.signal;++selectionVersion;++renderVersion;blob=null;selected=null;items=[];manualText=null;enableExports(false);list.replaceChildren();output.value='';controls.empty.hidden=false;controls.refresh.disabled=true;controls.refresh.setAttribute('aria-busy','true');report(tr('Načítám celý hrací den…','Loading the complete game day…'));
  try{const data=await allDayFixtures(async offset=>{const r=await fetch('/api/game-day?'+new URLSearchParams({org,action:'day',date,offset}),{signal}),body=await r.json();if(!r.ok)throw Error(body.error);return body;},{org,date,signal});if(owner!==session||!active)return;
   items=data.items;currentMode='day';controls.mode.value='day';for(const name of ['venue','competition']){const previous=controls[name].value,values=[...new Set(items.map(p=>p[name]))].filter(Boolean);controls[name].replaceChildren(node('option',tr('Vše','All'),{value:''}),...values.map(v=>node('option',v,{value:v})));controls[name].value=values.includes(previous)?previous:'';}
   controls.slide.value='0';renderList();report(data.source==='imported-snapshot'?tr('Pouze importované zápasy; živý rozpis HMS zatím není připojen.','Imported fixtures only; the live HMS schedule is not connected.'):items.length+' '+tr('zápasů · vyberte zápas pro pozvánku, nebo exportujte Game Day.','fixtures · select a match for an invitation, or export Game Day.'));await draw();
  }catch(error){if(owner===session&&!signal.aborted)fail(error);}finally{if(owner===session&&!signal.aborted){controls.refresh.disabled=false;controls.refresh.removeAttribute('aria-busy');}}
 }
 async function uploadBackground(file){if(!file)return;if(file.size>8*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error(tr('Nahrajte PNG/JPG/WebP do 8 MB.','Upload PNG/JPG/WebP up to 8 MB.'));
  const owner=session,version=++uploadVersion,asset=assetKey(),image=await createImageBitmap(file);let data;try{if(image.width*image.height>40000000)throw Error(tr('Obrázek je příliš velký.','Image is too large.'));const c=document.createElement('canvas'),z=Math.min(1,1920/Math.max(image.width,image.height));c.width=Math.round(image.width*z);c.height=Math.round(image.height*z);c.getContext('2d').drawImage(image,0,0,c.width,c.height);data=c.toDataURL('image/png');}finally{image.close();}
  if(owner!==session||version!==uploadVersion)return;settings.background=data;controls.background.value='';persist();try{await saveStudioAsset(asset,data);}catch{saveStatus.textContent=tr('Pozadí je použité; nepodařilo se ho uložit pro příště.','Background applied, but could not be saved for next time.');}if(owner===session&&version===uploadVersion)await draw();
 }
 async function mount(){const owner=++session;++renderVersion;++selectionVersion;++uploadVersion;loadController?.abort();items=[];selected=null;blob=null;manualText=null;jerseys={};panel.replaceChildren(node('p',tr('Obnovuji váš design…','Restoring your design…')));if(!await restore(owner)||!active)return;
  panel.replaceChildren();controls={};panel.className='panel gd-studio';
  const head=node('div',null,{className:'gd-head'});head.append(node('p','CONTENT STUDIO',{className:'eyebrow'}),node('h1','Game Day Preview & Reminder'),node('p',tr('Nová pozvánka. Váš design. Rovnou do týmové skupiny.','A new invitation. Your design. Straight to your team group.')));panel.append(head);
  const bar=node('div',null,{className:'gd-loadbar'});panel.append(bar);const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Prague',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  field('date',tr('Hrací den','Game date'),'date',today,bar).onchange=()=>load().catch(fail);
  select('mode',tr('Co tvoříme?','What are we creating?'),[['day','Game Day'],['match',tr('Pozvánka na zápas','Match invitation')]],'day',bar).onchange=()=>{currentMode=controls.mode.value;manualText=null;draw().catch(fail);};
  controls.refresh=action(tr('Načíst zápasy','Load fixtures'),load,bar,{id:'gd-refresh',className:'hms-refresh'});controls.refresh.setAttribute('data-hms-refresh','');
  const quick=node('div',null,{className:'gd-quick'});panel.append(quick);for(const [label,d]of [[tr('Dnes','Today'),0],[tr('Zítra','Tomorrow'),1]])action(label,()=>{controls.date.value=shiftCalendarDate(today,d);return load();},quick);for(const [label,d]of [[tr('← Předchozí den','← Previous day'),-1],[tr('Další den →','Next day →'),1]])action(label,()=>{controls.date.value=shiftCalendarDate(controls.date.value,d);return load();},quick);
  message=node('p','',{role:'status',className:'gd-status'});panel.append(message);
  const layout=node('div',null,{className:'gd-layout'}),sidebar=node('aside',null,{className:'gd-sidebar'}),stage=node('section',null,{className:'gd-stage'});layout.append(sidebar,stage);panel.append(layout);
  const browser=node('section',null,{className:'gd-browser'});browser.append(node('h2',tr('Zápasy','Fixtures')));sidebar.append(browser);
  for(const [name,label]of [['competition',tr('Soutěž','Competition')],['venue',tr('Stadion','Venue')]])select(name,label,[['',tr('Vše','All')]],'',browser).onchange=()=>filterChanged().catch(fail);
  select('columns',tr('Sloupce podle stadionu','Venue columns'),[['1',tr('Jeden sloupec','One column')],['2',tr('Dva sloupce','Two columns')]],'1',browser).onchange=()=>{manualText=null;controls.slide.value='0';draw().catch(fail);};
  list=node('div',null,{className:'gd-list'});browser.append(list);
  const venueCheck=node('details',null,{className:'gd-venue-check'});venueCheck.append(node('summary',tr('Údaje stadionu z HMS','Venue data from HMS')));sidebar.append(venueCheck);
  const venueNote=node('p',tr('Ověřte, zda HMS poskytuje logo a pozadí stadionu.','Check whether HMS supplies a venue logo and background.'),{className:'gd-note'}),venueChoice=node('select',null,{id:'gd-venue-source',disabled:true,ariaLabel:tr('Stadion z katalogu HMS','Venue from HMS catalog')}),venueState=node('div');venueCheck.append(venueNote,venueChoice,venueState);let venueData=null;
  const showVenue=()=>{venueState.replaceChildren();const item=venueData?.items.find(v=>v.id===venueChoice.value);if(!item)return;
   if(item.logoUrl){const logo=node('img',null,{src:'/api/studio-image?'+new URLSearchParams({url:item.logoUrl}),alt:item.name});venueState.append(logo);}
   const statuses={available:tr('Dostupné','Available'),empty:tr('Není vyplněno','Not filled in'),'not-exposed':tr('API údaj neposkytuje','Not exposed by API'),unsupported:tr('Vyplněno, ale formát není podporovaný','Provided, but format is unsupported')};
   venueState.append(node('p',tr('Logo: ','Logo: ')+statuses[item.availability.logo]),node('p',tr('Pozadí: ','Background: ')+statuses[item.availability.background]));
   action(tr('Kopírovat výsledek ověření','Copy verification result'),()=>navigator.clipboard.writeText(JSON.stringify({organization:organization(),venue:item,source:venueData.source},null,2)),venueState);
  };venueChoice.onchange=showVenue;
  action(tr('Ověřit Venues','Check Venues'),async()=>{const version=session,org=organization();venueNote.textContent=tr('Načítám stadiony z HMS…','Loading venues from HMS…');try{const response=await fetch('/api/studio?'+new URLSearchParams({catalog:'venues',org})),data=await response.json();if(version!==session||!active)return;if(!response.ok)throw Error(data.error);if(data.org!==org||!Array.isArray(data.items))throw Error(tr('Odpověď neodpovídá organizaci.','Organization mismatch.'));venueData=data;venueChoice.replaceChildren(node('option',tr('Vyberte stadion','Choose a venue'),{value:''}),...data.items.map(v=>node('option',v.name,{value:v.id})));venueChoice.disabled=false;if(data.items.some(v=>v.id===selected?.venueId))venueChoice.value=selected.venueId;venueNote.textContent=data.items.length+' '+tr('stadionů · načteno přímo z HMS','venues · loaded directly from HMS');showVenue();}catch(error){if(version===session)venueNote.textContent=error.message;}},venueCheck);
  const design=node('details',null,{open:matchMedia('(min-width:761px)').matches,className:'gd-design'});design.append(node('summary',tr('Vzhled a pozadí','Design and background')));sidebar.append(design);
  for(const [name,label,values]of [['design',tr('Šablona','Style'),designs.map(v=>[v,({clean:'Clean',crazy:'Crazy',technical:'Technical',artistic:'Artistic',pantha:'PHM Pantha'})[v]])],['format',tr('Formát obrázku','Image format'),Object.keys(formats).map(v=>[v,v+(v==='9:16'?' · Stories':'')])],['font',tr('Písmo','Font'),fonts.map(v=>[v,v])]])select(name,label,values,settings[name],design).onchange=()=>{settings[name]=controls[name].value;manualText=null;persist();draw().catch(fail);};
  for(const [name,label,type]of [['title',tr('Vlastní nadpis (volitelné)','Custom heading (optional)'),'text'],['accent',tr('Akcent','Accent'),'color'],['base',tr('Barva pozadí','Background color'),'color']]){const input=field(name,label,type,settings[name],design);if(name==='title')input.maxLength=70;input.oninput=()=>{settings[name]=input.value;persist();draw().catch(fail);};}
  controls.background=field('background',tr('Pozadí z veřejné HTTPS adresy','Background from a public HTTPS URL'),'url',settings.background.startsWith('data:')?'':settings.background,design);controls.background.onchange=async()=>{const owner=session;++uploadVersion;settings.background=controls.background.value;persist();await removeStudioAsset(assetKey()).catch(()=>{});if(owner===session)draw().catch(fail);};
  const upload=field('upload',tr('Nahrát vlastní pozadí','Upload a background'),'file','',design);upload.accept='image/png,image/jpeg,image/webp';upload.onchange=()=>uploadBackground(upload.files[0]).catch(fail);
  action(tr('Odebrat vlastní pozadí','Remove custom background'),async()=>{const owner=session;++uploadVersion;settings.background='';controls.background.value='';upload.value='';persist();await removeStudioAsset(assetKey()).catch(()=>{});if(owner===session)await draw();},design);
  saveStatus=node('p',tr('Design se pamatuje zvlášť pro každou organizaci v tomto prohlížeči.','Design is remembered separately for each organization in this browser.'),{className:'gd-note'});design.append(saveStatus);
  controls.jerseyBox=node('section',null,{className:'gd-jerseys',hidden:true});controls.jerseyBox.append(node('h2',tr('Dresy pro tento zápas','Jerseys for this game')));sidebar.append(controls.jerseyBox);
  for(const [side,label]of [['home',tr('Domácí','Home')],['away',tr('Hosté','Away')]]){const row=node('div',null,{className:'gd-jersey'}),mini=node('canvas',null,{ariaLabel:label});controls[side+'Canvas']=mini;row.append(mini);field(side,label,'color','#ffffff',row).oninput=()=>{jerseys[side]=controls[side].value;updateJerseys();draw().catch(fail);};controls[side+'Info']=node('small');row.append(controls[side+'Info']);controls.jerseyBox.append(row);}
  action(tr('Použít dresy z HMS','Use HMS jerseys'),()=>{jerseys={};return draw();},controls.jerseyBox);sidebar.insertBefore(controls.jerseyBox,design);
  controls.officialBox=node('details',null,{className:'gd-officials',hidden:true});controls.officialBox.append(node('summary',tr('Obsluha zápasu','Game Officials')));sidebar.insertBefore(controls.officialBox,design);
  const check=(name,label,fn)=>{const wrapper=node('label',label),input=node('input',null,{type:'checkbox',id:'gd-'+name,checked:true});wrapper.prepend(input);controls.officialBox.append(wrapper);input.onchange=()=>{fn(input.checked);draw().catch(fail);};return input;};
  controls.officialEnabled=check('official-enabled',tr('Zobrazit obsluhu zápasu','Show game officials'),v=>{officials.enabled=v;});
  for(const role of officialRoles){
   controls['official-visible-'+role.id]=check('official-visible-'+role.id,tr('Zobrazit: ','Show: ')+role.label[en()?'en':'cs'],v=>{officials.visible[role.id]=v;});
   const label=node('label',role.label[en()?'en':'cs']),input=node('textarea',null,{id:'gd-official-'+role.id,rows:2,maxLength:8000,ariaLabel:role.label[en()?'en':'cs']});label.append(input);controls.officialBox.append(label);controls['official-'+role.id]=input;
   input.oninput=()=>{officials.overrides[role.id]=input.value;draw().catch(fail);};
   const source=node('small');controls['official-source-'+role.id]=source;controls.officialBox.append(source);
  }
  controls.officialHideEmpty=check('official-hide-empty',tr('Automaticky skrýt nevyplněné pozice','Automatically hide empty roles'),v=>{officials.hideEmpty=v;});
  controls.officialBox.append(node('p',tr('Jedno jméno na řádek. Úpravy platí jen pro aktuální grafiku.','One name per line. Changes apply only to this graphic.'),{className:'gd-note'}));
  action(tr('Obnovit hodnoty z HMS','Restore HMS values'),()=>{resetOfficials();return draw();},controls.officialBox);
  const slidebar=node('div',null,{className:'gd-slides'});controls.previous=action(tr('← Předchozí Story','← Previous Story'),()=>{controls.slide.value=String(Math.max(0,Number(controls.slide.value)-1));manualText=null;return draw();},slidebar);select('slide',tr('List','Slide'),[['0','1 / 1']],'0',slidebar).onchange=()=>{manualText=null;draw().catch(fail);};controls.next=action(tr('Další Story →','Next Story →'),()=>{controls.slide.value=String(Number(controls.slide.value)+1);manualText=null;return draw();},slidebar);stage.append(slidebar);
  const frame=node('div',null,{className:'gd-preview'});canvas=node('canvas',null,{ariaLabel:tr('Náhled pozvánky','Invitation preview')});controls.empty=node('div',tr('Vyberte hrací den a zápas.','Choose a date and a fixture.'),{className:'gd-empty'});frame.append(canvas,controls.empty);stage.append(frame);
  const exports=node('div',null,{className:'gd-exports'});stage.append(exports);
  const file=()=>new File([blob],['HMS',organization(),controls.date.value,currentMode,settings.design,String(Number(controls.slide.value)+1)].join(' ')+'.png',{type:'image/png'});
  controls.whatsapp=action('Share to WhatsApp',async()=>{if(!blob)return;const result=await shareInvitation({file:file(),text:output.value});if(result==='fallback')report(tr('Obrázek je stažený a WhatsApp má připravený text. Vyberte skupinu a přiložte stažený obrázek.','Image downloaded and WhatsApp text prepared. Choose your group and attach the downloaded image.'));},exports,{className:'gd-whatsapp',disabled:true});
  controls.download=action(tr('Stáhnout PNG','Download PNG'),()=>{if(blob)downloadGraphic(file());},exports,{disabled:true});
  const textBox=node('section',null,{className:'gd-text'});textBox.append(node('h2',tr('Text, který odejde s obrázkem','Text to share with your image')));output=node('textarea',null,{rows:14,id:'gd-message',ariaLabel:tr('Text pozvánky','Invitation text')});output.oninput=()=>{manualText=output.value;textSnapshot=output.value;};textBox.append(output);action(tr('Kopírovat text','Copy text'),()=>navigator.clipboard.writeText(output.value),textBox);stage.append(textBox);
  const templateBox=node('details',null,{className:'gd-template'});templateBox.append(node('summary',tr('Upravit přednastavený text pozvánky','Edit the invitation text template')));textBox.append(templateBox);const template=node('textarea',null,{rows:12,value:settings.templates[en()?'en':'cs'],id:'gd-text-template',ariaLabel:tr('Přednastavený text','Text template')});templateBox.append(template);template.oninput=()=>{settings.templates[en()?'en':'cs']=template.value.slice(0,10000);manualText=null;persist();draw().catch(fail);};
  const tags=node('div',null,{className:'gd-tags'});templateBox.append(tags);for(const [key,label]of [['date',tr('Datum','Date')],['day',tr('Den','Weekday')],['time',tr('Čas','Time')],['venue',tr('Stadion','Venue')],['home',tr('Domácí','Home')],['away',tr('Hosté','Away')],['competition',tr('Soutěž','Competition')],['link',tr('Detail zápasu','Match detail')],['analysis',tr('Analýzy zápasu','Match analysis')]])action('+ '+label,()=>{template.setRangeText('{'+key+'}',template.selectionStart,template.selectionEnd,'end');template.dispatchEvent(new Event('input'));},tags);
  action(tr('Obnovit výchozí text','Restore default text'),()=>{template.value=invitationTemplates[en()?'en':'cs'];template.dispatchEvent(new Event('input'));},templateBox);
  stage.append(node('p',tr('Ve WhatsAppu vyberete skupinu a potvrdíte odeslání. Pokud zařízení neumí předat obrázek i text společně, stáhne se PNG a WhatsApp se otevře s připraveným textem.','Choose a group and confirm sending in WhatsApp. If your device cannot share image and text together, the PNG downloads and WhatsApp opens with the text.'),{className:'gd-note'}));
  await load();
 }
 button.onclick=()=>{active=true;workspace.hidden=true;intro.hidden=true;$('teamComparePanel').hidden=true;panel.hidden=false;for(const id of ['games','insights','teamCompare','gameDay'])$(id).setAttribute('aria-pressed',String(id==='gameDay'));const url=new URL(location.href);url.searchParams.set('section','game-day');history.replaceState(null,'',url);mount().catch(fail);};
 for(const id of ['games','insights','teamCompare'])$(id).addEventListener('click',()=>{active=false;++session;++renderVersion;++selectionVersion;++uploadVersion;loadController?.abort();blob=null;panel.replaceChildren();panel.hidden=true;button.setAttribute('aria-pressed','false');});
 $('org').addEventListener('change',()=>{if(active)mount().catch(fail);});
}
