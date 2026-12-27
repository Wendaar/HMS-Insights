import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {server} from '../src/server.js';
import {createMediaMappingHandler} from '../src/web/media-mapping-handler.js';
import {readMediaAssets} from '../src/app/media-mapping.js';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const output='artifacts/arena-configuration';await mkdir(output,{recursive:true});
const id=n=>`${String(n).padStart(8,'0')}-1111-4111-8111-111111111111`,gameId=id(1),otherGame=id(2),home={id:id(3),name:'Spiders'},away={id:id(4),name:'Smíchov'};
const rows=new Map(),store={async get(org){return structuredClone(rows.get(org)??null);},async save(org,slug,draft,revision){const old=rows.get(org);if((old?.revision??0)!==revision)return null;const row={draft:structuredClone(draft),published:old?.published??null,revision:revision+1};rows.set(org,row);return structuredClone(row);},async publish(org,slug,revision){const row=rows.get(org);if(!row||row.revision!==revision)return null;row.published=structuredClone(row.draft);row.publishedAt=new Date().toISOString();row.revision++;return structuredClone(row);}};
const asset=(await readMediaAssets('PHM')).find(a=>a.path.endsWith('/shared/test-tone.wav'));
const binding={scope:'default',targetId:null,cue:'ingame',side:'both',assetId:asset.id,volume:1,loop:true};
await store.save('PHM','library',{schemaVersion:1,org:'PHM',bindings:[binding]},0);await store.publish('PHM','library',1);
const handler=createMediaMappingHandler({env:{VERCEL_ENV:'preview',HMS_PHM_API_TOKEN:'fixture-token',HMS_PHM_TOOLS_ADMIN_SECRET:'fixture-admin',HMS_EUCHL_TOOLS_ADMIN_SECRET:'other-admin'},store,loadSponsors:async org=>({org:org.code,teams:[],items:[]})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const root=`http://127.0.0.1:${server.address().port}`;
const errors=[],requests=[];let browser;
try{
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  async function device(legacy=false){
    const c=await browser.newContext({viewport:{width:360,height:900}});c.on('page',p=>p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);}));
    await c.addInitScript(({legacy})=>{
      try{if(legacy&&!localStorage.getItem('show:colors:v2:PHM'))localStorage.setItem('show:colors:v2:PHM',JSON.stringify({goal:'#345678'}));}catch{}
      window.configTest={tracks:[],spoken:[]};window.Audio=class{constructor(){window.configTest.tracks.push(this);}async play(){this.paused=false;}pause(){this.paused=true;}load(){}removeAttribute(){}};
      Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[{voiceURI:'fixture-cs',name:'Český test',lang:'cs-CZ'}],addEventListener(){},cancel(){},resume(){},pause(){},speak(u){window.configTest.spoken.push(u);}}});window.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
    },{legacy});
    await c.route('**/api/media-mapping?*',async route=>{const r=route.request(),url=new URL(r.url());requests.push({org:url.searchParams.get('org'),action:url.searchParams.get('action')??'public',method:r.method()});let status=200,json;await handler({method:r.method(),query:Object.fromEntries(url.searchParams),headers:{...await r.allHeaders(),host:url.host},body:r.postData()},{setHeader(){},status(s){status=s;return this;},json(v){json=v;}});await route.fulfill({status,json});});
    await c.route('**/api/studio?*',route=>route.fulfill({json:new URL(route.request().url()).searchParams.has('catalog')?{organizations:[{code:'PHM',name:'PHM test'},{code:'EUCHL',name:'EUCHL test'}]}:{items:[gameId,otherGame].map(gameId=>({gameId,home,away})),source:'HMS',hasMore:false}}));
    await c.route('**/api/sponsors?*',route=>route.fulfill({json:{org:new URL(route.request().url()).searchParams.get('org'),teams:[],items:[]}}));
    await c.route('**/api/broadcast?*',route=>route.fulfill({json:{org:new URL(route.request().url()).searchParams.get('org'),gameId:new URL(route.request().url()).searchParams.get('gameId'),schemaVersion:1,home,away,showControl:{types:['goal'],events:[]}}}));
    return c;
  }
  const a=await device(true),b=await device(),editor=await a.newPage(),operatorA=await a.newPage(),operatorB=await b.newPage();await operatorA.clock.install();await operatorB.clock.install();
  const pad=(p,id)=>p.locator(`[data-cue="${id}"]`),color=(p,id)=>pad(p,id).evaluate(el=>el.style.getPropertyValue('--pad-color'));
  async function manual(p){await p.goto(root+'/show-control?org=PHM&mode=manual');await p.waitForFunction(()=>document.querySelectorAll('#pads .pad').length===12);}
  await Promise.all([manual(operatorA),manual(operatorB)]);
  assert.equal(await color(operatorA,'goal-home'),'#345678');assert.equal(await color(operatorB,'goal-home'),'#20314a');
  await editor.goto(root+'/media-mapping?org=PHM#buttonColors');await editor.waitForFunction(()=>document.querySelectorAll('[data-pad-color]').length===12);
  assert.equal(await editor.locator('[data-pad-color="goal-home"]').isDisabled(),true);
  await editor.fill('#secret','other-admin');await editor.click('#unlock');assert.equal(await editor.locator('[data-pad-color="goal-home"]').isDisabled(),true);
  await editor.fill('#secret','fixture-admin');await editor.click('#unlock');await editor.waitForFunction(()=>!document.querySelector('[data-pad-color="goal-home"]').disabled);
  async function central(id,value){await editor.locator(`[data-pad-color="${id}"]`).evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));},value);}
  async function save(){await editor.click('#save');await editor.waitForFunction(()=>!document.querySelector('#publish').disabled);}
  async function publish(){await editor.click('#publish');await editor.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Zveřejněno'));}
  await central('goal-home','#aabb22');await central('goal-away','#2233aa');await save();
  await operatorB.locator('#matchSettings').evaluate(el=>el.open=true);await operatorB.click('#refresh');await operatorB.waitForFunction(()=>document.querySelectorAll('#pads .pad').length===12);assert.equal(await color(operatorB,'goal-home'),'#20314a');
  await publish();assert.deepEqual((await store.get('PHM')).published.bindings,[binding]);
  await Promise.all([manual(operatorA),manual(operatorB)]);assert.equal(await color(operatorB,'goal-home'),'#aabb22');assert.equal(await color(operatorB,'goal-away'),'#2233aa');assert.equal(await color(operatorA,'goal-home'),'#345678');
  // Direct grid editing works even when no sound is mapped, and never starts sound.
  await operatorA.click('#editColors');await pad(operatorA,'goal-home').click();assert.match(await operatorA.locator('#padColorSource').textContent(),/Zachovaná lokální/);assert.equal(await operatorA.evaluate(()=>window.configTest.tracks.length),0);await operatorA.locator('#quick').evaluate(el=>el.open=true);await operatorA.locator('[data-play-id="quick:offside"]').click();assert.equal(await operatorA.evaluate(()=>window.configTest.spoken.length),0);
  await operatorA.click('#inheritPadColor');assert.equal(await color(operatorA,'goal-home'),'#aabb22');assert.equal(await color(operatorA,'goal-away'),'#345678');
  assert.deepEqual(await operatorA.evaluate(()=>JSON.parse(localStorage.getItem('show:colors:v2:PHM'))),{goal:'#345678','goal-home':null});
  await pad(operatorA,'goal-away').click();await operatorA.locator('#editPadColor').evaluate(el=>{el.value='#cc8899';el.dispatchEvent(new Event('input',{bubbles:true}));});assert.equal(await color(operatorA,'goal-away'),'#cc8899');assert.equal(await color(operatorB,'goal-away'),'#2233aa');
  // A subsequent central publication reaches a clean device but preserves overrides.
  await central('goal-home','#11aa33');await central('goal-away','#3355ff');await save();await publish();await Promise.all([manual(operatorA),manual(operatorB)]);
  assert.equal(await color(operatorA,'goal-home'),'#11aa33');assert.equal(await color(operatorA,'goal-away'),'#cc8899');assert.equal(await color(operatorB,'goal-away'),'#3355ff');
  await operatorA.click('#editColors');await operatorA.click('#inheritAllColors');assert.equal(await color(operatorA,'goal-away'),'#3355ff');await operatorA.click('#editColors');
  await pad(operatorA,'ingame-home').click();assert.equal(await pad(operatorA,'ingame-home').getAttribute('aria-pressed'),'true');
  await operatorA.click('#editColors');const count=await operatorA.evaluate(()=>window.configTest.tracks.length);await pad(operatorA,'ingame-away').click();assert.equal(await operatorA.evaluate(()=>window.configTest.tracks.length),count);assert.equal(await pad(operatorA,'ingame-home').getAttribute('aria-pressed'),'true');await operatorA.click('#stop');await operatorA.click('#editColors');
  // Match-scoped HYPE across manual, LIVE and HYBRID without altering templates.
  await operatorA.locator('#arenaSetup').evaluate(el=>el.open=true);await operatorA.fill('#homeName','Spiders');await operatorA.fill('#awayName','Smíchov');await operatorA.click('#saveTeams');await operatorA.locator('[data-hype=away]').click();assert.match(await operatorA.locator('#hypeTeam').textContent(),/Smíchov/);await manual(operatorA);assert.equal(await operatorA.locator('[data-hype=away]').getAttribute('aria-pressed'),'true');
  await operatorB.goto(root+'/show-control?'+new URLSearchParams({org:'PHM',gameId,mode:'live'}));await operatorB.waitForFunction(()=>document.querySelector('#connection').dataset.state==='live');await operatorB.locator('[data-hype=home]').click();assert.match(await operatorB.locator('#hypeTeam').textContent(),/Spiders/);
  await operatorB.goto(root+'/show-control?'+new URLSearchParams({org:'PHM',gameId,mode:'hybrid'}));await operatorB.waitForFunction(()=>document.querySelector('#connection').dataset.state==='live');assert.equal(await operatorB.locator('[data-hype=home]').getAttribute('aria-pressed'),'true');
  await operatorB.goto(root+'/show-control?'+new URLSearchParams({org:'PHM',gameId:otherGame,mode:'live'}));await operatorB.waitForFunction(()=>document.querySelector('#connection').dataset.state==='live');assert.equal(await operatorB.locator('[data-hype=neutral]').getAttribute('aria-pressed'),'true');
  // Every range has a live value and restores organization-local settings.
  await operatorA.locator('summary').filter({hasText:'Zvuk a hlasatel'}).click();await operatorA.locator('#templateSettings').evaluate(el=>el.open=true);
  const values={volume:73,effectVolume:42,voiceVolume:100,rate:1.25,pitch:1.1,speechPause:225,duck:20,templateRate:1.2,templatePitch:1.15,templatePause:400};
  for(const [id,value] of Object.entries(values)){await operatorA.locator('#'+id).evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));},value);const text=await operatorA.locator('#'+id+'Value').textContent();assert.match(text,new RegExp(['rate','pitch','templateRate','templatePitch'].includes(id)?'×':['speechPause','templatePause'].includes(id)?'ms':'%'));assert.equal(text,await operatorA.locator('#'+id).getAttribute('aria-valuetext'));}
  await operatorA.click('#templateReset');
  async function finishSpeech(){for(let i=0;i<60;i++){await operatorA.evaluate(()=>{const u=window.configTest.spoken.find(u=>!u.completed);if(u){u.completed=true;u.onend();}});await operatorA.clock.fastForward(250);if((await operatorA.locator('#now').textContent())==='Žádný zvuk nehraje')return;}throw Error('Speech did not finish');}
  await operatorA.click('#testNeutralGoal');await finishSpeech();const neutral=await operatorA.evaluate(()=>window.configTest.spoken.map(u=>u.text));await operatorA.evaluate(()=>window.configTest.spoken=[]);await operatorA.click('#testHypeGoal');await finishSpeech();const hype=await operatorA.evaluate(()=>window.configTest.spoken.map(u=>u.text));assert.deepEqual(hype.slice(0,neutral.length),neutral);assert.match(hype.join(' '),/Fanoušci/);assert.equal(await operatorA.locator('[data-hype=away]').getAttribute('aria-pressed'),'true');
  await operatorA.locator('#matchSettings').evaluate(el=>el.open=true);await operatorA.selectOption('#org','EUCHL');await operatorA.waitForFunction(()=>document.querySelectorAll('#pads .pad').length===12);assert.equal(await color(operatorA,'goal-home'),'#20314a');assert.equal(await operatorA.locator('#rateValue').textContent(),'1,15×');assert.equal(await operatorA.locator('[data-hype=neutral]').getAttribute('aria-pressed'),'true');
  for(const width of [320,360,480]){await operatorA.setViewportSize({width,height:900});await operatorA.click('#editColors');await pad(operatorA,'goal-home').click();assert.equal(await operatorA.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await operatorA.screenshot({path:`${output}/operator-${width}.png`,fullPage:true});await operatorA.click('#editColors');}
  await editor.setViewportSize({width:360,height:900});assert.equal(await editor.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await editor.screenshot({path:output+'/central-360.png',fullPage:true});
  assert.deepEqual(errors,[]);assert.ok(requests.filter(r=>r.method==='POST').every(r=>['save','publish'].includes(r.action)));
  const report={result:'passed',checks:['two independent browser contexts share published HOME/AWAY colors','protected draft versus publication','existing audio bindings unchanged','wrong-organization admin denied','legacy local colors retained','per-pad inheritance and local overrides','central republish preserves local overrides','edit clicks never play audio, including unmapped pads','active pad remains distinct','HYPE follows manual/LIVE/HYBRID match identity and names','all sliders update numeric values','same-goal neutral/hype comparison without changing selected HYPE','organization isolation','320/360/480 px layouts'],limitations:['Shared store and HMS are fixtures; actual save/publish handler and browser clients execute unchanged. No production writes.']};await writeFile(output+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
