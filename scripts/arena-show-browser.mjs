import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {server} from '../src/server.js';
import {effectSlots} from '../public/show-control/arena.js';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const output='artifacts/arena-show-v2';await mkdir(output,{recursive:true});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const root=`http://127.0.0.1:${server.address().port}`;
let browser;
try{
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  const context=await browser.newContext({viewport:{width:360,height:900}}),page=await context.newPage(),errors=[],requests=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  page.on('request',r=>{if(r.url().includes('/api/'))requests.push({url:r.url(),method:r.method()});});
  await page.clock.install();
  await page.addInitScript(()=>{
    window.arenaTest={spoken:[],tracks:[]};
    Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[{voiceURI:'cs-test',name:'Český test',lang:'cs-CZ',localService:true}],addEventListener(){},cancel(){},pause(){},resume(){},speak(u){window.arenaTest.spoken.push(u);}}});
    window.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
    window.Audio=class{constructor(url){this.url=url;window.arenaTest.tracks.push(this);}async play(){this.paused=false;}pause(){this.paused=true;}removeAttribute(){}load(){}};
  });
  const id='11111111-1111-4111-8111-111111111111',home={id:'22222222-2222-4222-8222-222222222222',name:'Home'},away={id:'33333333-3333-4333-8333-333333333333',name:'Away'};
  let outage=false,missing=false;
  await context.route('**/api/studio?*',route=>route.fulfill({json:new URL(route.request().url()).searchParams.has('catalog')?{organizations:[{code:'PHM',name:'PHM test'},{code:'EUCHL',name:'EUCHL test'}]}:{source:'HMS',items:[{gameId:id,home,away}],hasMore:false}}));
  await context.route('**/api/sponsors?*',route=>route.fulfill({json:{org:new URL(route.request().url()).searchParams.get('org'),items:[],bindings:[]}}));
  await context.route('**/api/media-mapping?*',route=>{const org=new URL(route.request().url()).searchParams.get('org');return route.fulfill({json:{org,storageReady:true,config:{org,bindings:missing?[]:effectSlots.map(([cue])=>({scope:'default',targetId:null,cue,side:'both',assetId:cue,volume:1}))},assets:effectSlots.map(([id])=>({id,title:id,owner:org,path:'/media/audio/shared/test-tone.wav',checksum:'test'}))}});});
  await context.route('**/api/broadcast?*',route=>outage?route.fulfill({status:503,json:{error:'Fixture outage'}}):route.fulfill({json:{schemaVersion:1,org:new URL(route.request().url()).searchParams.get('org'),gameId:id,home,away,match:{lineupAvailable:false,roster:[]},showControl:{types:['goal'],events:[{id:'goal:1',type:'goal',side:'home',clock:'03:20',text:'Gól týmu Home.',goal:{side:'home',team:'Home',clock:'03:20',scorer:{name:'',number:null},assists:[],score:null}}]}}}));
  const setup=()=>page.locator('#matchSettings').evaluate(el=>el.open=true);
  async function finish(){
    for(let i=0;i<100;i++){
      await page.evaluate(()=>{const t=window.arenaTest.tracks.find(t=>!t.paused&&!t.completed&&t.onended);if(t){t.completed=true;t.onended();return;}const u=window.arenaTest.spoken.find(u=>!u.completed);if(u){u.completed=true;u.onend?.();}});
      await page.clock.fastForward(250);
      if((await page.locator('#now').textContent())==='Žádný zvuk nehraje')return;
    }throw new Error('Sequence did not finish');
  }
  async function clearLog(){await page.click('#stop');await page.evaluate(()=>{window.arenaTest.spoken=[];window.arenaTest.tracks=[];});}
  await page.goto(root+'/show-control?org=PHM');await page.locator('#org:not([disabled])').waitFor({state:'attached'});
  await setup();await page.selectOption('#mode','manual');await page.locator('#arenaSetup[open]').waitFor();
  await page.fill('#homeName','Spiders');await page.fill('#awayName','Smíchov');await page.fill('#homeShort','SPI');await page.fill('#homePronunciation','Spajdrs');await page.click('#saveTeams');await page.locator('[data-hype=home]').click();
  assert.equal(await page.locator('#rate').inputValue(),'1.15');
  await page.click('#openGoal');await page.fill('#manualClock','14:16');await page.fill('#manualNumber','78');await page.fill('#manualName','Martin Misík');await page.fill('#assist1','Jan Novák');await page.fill('#assist2','Petr Svoboda');await page.fill('#scoreHome','3');await page.fill('#scoreAway','2');
  const remoteBefore=requests.filter(r=>/api\/(broadcast|studio|sponsors)/.test(r.url)).length;
  await page.locator('#manualForm button[type=submit]').click();await page.waitForFunction(()=>window.arenaTest.tracks.some(t=>!t.paused));assert.equal(await page.locator('#now').textContent(),'Efekt: announcement-intro');
  await finish();let speech=await page.evaluate(()=>window.arenaTest.spoken.map(u=>u.text).join(' '));assert.match(speech,/Spajdrs/);assert.match(speech,/Martin Misík/);assert.match(speech,/Fanoušci/);
  assert.equal(await page.locator('.event').count(),0);assert.equal(requests.filter(r=>/api\/(broadcast|studio|sponsors)/.test(r.url)).length,remoteBefore);
  await clearLog();await page.locator('#quick').evaluate(el=>el.open=true);await page.locator('[data-play-id="quick:offside"]').click();await finish();speech=await page.evaluate(()=>window.arenaTest.spoken.map(u=>u.text).join(' '));assert.equal(speech,'Ofsajd.');
  await clearLog();await page.locator('#manualForm button[type=submit]').click();await page.waitForFunction(()=>window.arenaTest.tracks.some(t=>!t.paused));await page.click('#stop');await page.clock.fastForward(3000);assert.equal(await page.evaluate(()=>window.arenaTest.spoken.length),0);
  // Missing mappings are skipped, and incomplete player data stays usable.
  missing=true;await setup();await page.selectOption('#mode','test');await setup();await page.selectOption('#mode','manual');await page.click('#openGoal');await page.fill('#manualNumber','10');await page.locator('#manualForm button[type=submit]').click();await finish();speech=await page.evaluate(()=>window.arenaTest.spoken.map(u=>u.text).join(' '));assert.match(speech,/číslo deset/);assert.doesNotMatch(speech,/Stav utkání|undefined|null/);
  // Hype is match-local, and a new manual match defaults to neutral.
  await page.locator('#arenaSetup').evaluate(el=>el.open=true);await page.click('#newArena');assert.equal(await page.locator('#hype').inputValue(),'neutral');
  await setup();await page.selectOption('#mode','hybrid');await page.selectOption('#game',id);await page.waitForFunction(()=>document.querySelector('#connection').textContent.includes('sestava není dostupná'));
  await page.click('#openGoal');assert.equal(await page.locator('#manualClock').inputValue(),'03:20');assert.equal(await page.locator('#manualName').inputValue(),'');assert.equal(await page.locator('#hype').inputValue(),'neutral');
  await clearLog();await page.fill('#manualNumber','8');await page.locator('#manualForm button[type=submit]').click();await finish();speech=await page.evaluate(()=>window.arenaTest.spoken.map(u=>u.text).join(' '));assert.match(speech,/Čas tři dvacet/);assert.match(speech,/číslo osm/);assert.doesNotMatch(speech,/Fanoušci/);
  outage=true;await setup();await page.click('#refresh');await page.waitForFunction(()=>document.querySelector('#connection').textContent.includes('nedostupné'));assert.equal(await page.locator('.event .play').isDisabled(),true);
  await page.click('#openGoal');assert.equal(await page.locator('#manualClock').inputValue(),'');assert.match(await page.locator('#manualSource').textContent(),/zastaralé/);
  await page.locator('#quick').evaluate(el=>el.open=true);await page.fill('#customText','Technická informace.');await page.click('#sayCustom');await finish();
  // Explicit ducking also works for LIVE ledger speech; any new pad still replaces it.
  outage=false;await setup();await page.click('#refresh');await page.waitForFunction(()=>document.querySelector('#connection').dataset.state==='live');
  await page.locator('summary').filter({hasText:'Zvuky a týmové profily'}).click();await page.selectOption('#profile','default');await page.selectOption('#kind','ingame');
  await page.locator('#upload').setInputFiles({name:'operator.wav',mimeType:'audio/wav',buffer:Buffer.from('fixture; Audio is mocked')});await page.waitForFunction(()=>!document.querySelector('[data-cue="ingame-home"]').disabled);
  await page.locator('#padColor').evaluate(el=>{el.value='#eedd55';el.dispatchEvent(new Event('input'));});await page.waitForFunction(()=>document.querySelector('[data-cue="ingame-home"]').style.getPropertyValue('--pad-color')==='#eedd55');
  await page.locator('#duckEnabled').evaluate(el=>{el.checked=true;el.dispatchEvent(new Event('change'));});await clearLog();
  await page.locator('[data-cue="ingame-home"]').click();assert.equal(await page.locator('[data-cue="ingame-home"]').getAttribute('aria-pressed'),'true');
  await page.locator('.event .play').click();await page.waitForFunction(()=>window.arenaTest.spoken.length>0);
  assert.equal(await page.evaluate(()=>window.arenaTest.tracks[0].paused),false);assert.equal(await page.evaluate(()=>window.arenaTest.tracks[0].volume),.65*.12);
  await page.click('#stop');assert.equal(await page.evaluate(()=>window.arenaTest.tracks.every(t=>t.paused)),true);
  // Organization-local device settings and all narrow layouts.
  await setup();await page.selectOption('#org','EUCHL');assert.equal(await page.locator('#hype').inputValue(),'neutral');assert.equal(await page.locator('#homeName').inputValue(),'');
  for(const width of [320,360,480]){await page.setViewportSize({width,height:900});await page.locator('#quick').evaluate(el=>el.open=true);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.screenshot({path:`${output}/arena-${width}.png`,fullPage:true});}
  // A direct manual preview link works without restoring a previously selected HMS mode.
  const manualPage=await context.newPage(),manualRequests=[];manualPage.on('request',r=>manualRequests.push(r.url()));
  await manualPage.goto(root+'/show-control?org=PHM&mode=manual');await manualPage.waitForFunction(()=>document.querySelector('#connection').textContent.includes('ARENA MANUAL'));
  assert.equal(await manualPage.locator('#mode').inputValue(),'manual');assert.equal(manualRequests.some(url=>/api\/(broadcast|sponsors)/.test(url)),false);await manualPage.close();
  // Unknown requested organizations enter isolated local mode, never the first tenant.
  const unknown=await context.newPage();await unknown.goto(root+'/show-control?org=UNKNOWN');await unknown.waitForFunction(()=>document.querySelector('#org').value==='LOCAL-TEST');assert.equal(await unknown.locator('#mode').inputValue(),'manual');await unknown.close();
  assert.ok(requests.every(r=>r.method==='GET'));assert.deepEqual(errors,[]);
  const report={result:'passed',widths:[320,360,480],checks:['manual goal with full/number-only facts','intro/effects wait for completion','STOP during intro','neutral quick announcement under HOME HYPE','team pronunciation','no HMS requests during manual playback','missing effects','new match resets hype','hybrid time without roster','outage blocks LIVE but permits manual speech','organization isolation','no HMS writes','no horizontal overflow'],limitations:['API, speech and media are fixtures; actual Czech voices and PA require device listening test']};
  await writeFile(output+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
