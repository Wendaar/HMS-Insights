// Optional venue/device check: uses actual Web Speech, without changing OS volume.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {server} from '../src/server.js';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
await new Promise(r=>server.listen(0,'127.0.0.1',r));const root=`http://127.0.0.1:${server.address().port}`;
let browser;
try{
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  const page=await browser.newPage();
  await page.addInitScript(()=>{
    window.nativeVoiceCheck=[];const speak=speechSynthesis.speak.bind(speechSynthesis);
    speechSynthesis.speak=u=>{const record={text:u.text,rate:u.rate,pitch:u.pitch,voice:u.voice?.name,start:performance.now()};window.nativeVoiceCheck.push(record);u.addEventListener('end',()=>{record.result='end';record.durationMs=Math.round(performance.now()-record.start);});u.addEventListener('error',e=>record.result=e.error);speak(u);};
  });
  await page.route('**/api/studio?*',r=>r.fulfill({json:{organizations:[{code:'VOICE-TEST',name:'Local voice test'}]}}));
  await page.route('**/api/media-mapping?*',r=>r.fulfill({json:{org:'VOICE-TEST',storageReady:false,config:{org:'VOICE-TEST',bindings:[]},assets:[]}}));
  await page.goto(root+'/show-control?org=VOICE-TEST&mode=manual');
  await page.waitForFunction(()=>speechSynthesis.getVoices().some(v=>/^cs/i.test(v.lang)));
  await page.locator('summary').filter({hasText:'Zvuk a hlasatel'}).click();await page.locator('#templateSettings').evaluate(el=>el.open=true);
  const results=[];
  for(const mode of ['neutral','hype']){
    await page.selectOption('#templateMode',mode);const before=await page.evaluate(()=>window.nativeVoiceCheck.length),start=Date.now();
    await page.click('#templateTest');await page.waitForFunction(()=>document.querySelector('#now').textContent==='Žádný zvuk nehraje',null,{timeout:60000});
    const segments=await page.evaluate(n=>window.nativeVoiceCheck.slice(n),before);assert.ok(segments.length>0);assert.ok(segments.every(s=>s.result==='end'),JSON.stringify(segments));
    results.push({mode,durationMs:Date.now()-start,segments:segments.map(({start,...s})=>s)});
  }
  const report={result:'passed',results,limitations:['Native completion/prosody parameters verified; listening quality and venue PA gain were not measured. OS volume was not changed.']};
  await mkdir('artifacts/arena-show-v2',{recursive:true});await writeFile('artifacts/arena-show-v2/native-voice.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
