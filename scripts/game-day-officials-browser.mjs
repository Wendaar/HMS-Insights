// Synthetic browser matrix on both public origins. No production writes.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {server} from '../src/server.js';
import {gameOfficials} from '../public/studio/game-day-officials.js';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const out=process.env.STUDIO_TEST_OUTPUT||'test-output/officials';await mkdir(out,{recursive:true});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const local='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:'msedge',headless:true});
const id=n=>`${String(n).padStart(8,'0')}-1111-4111-8111-111111111111`;
const cases=[{referee:'Jan Novák',timekeeper:'Petr Svoboda'},{referee:['Jan Novák','Martin Dvořák'],timekeeper:'Petr Svoboda'},
 {referee:['Ing. Štěpán Alexandr Dvořák Novotný Žluťoučký','Martin Dvořák','Alena Černá'],timekeeper:['Petr Svoboda','Tereza Šťastná']},
 {referee:'Jan Novák'},{timekeeper:'Petr Svoboda'},{}];
const fixture=(org,n)=>({org,gameId:id(n+1),date:'2026-12-10',time:'20:00',competition:'League',group:'Group',phase:'Season',venue:'Arena',
 home:{id:id(8),name:'Home Team',preview:null},away:{id:id(9),name:'Away Team',preview:null},branding:{},officials:gameOfficials(cases[n]),links:{game:'/game-center/'+id(n+1),compare:null}});
const report={synthetic:true,origins:[],pngs:[],scenarios:[],errors:[]};let previews=0;
try{
 const context=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
 await context.addInitScript(()=>{
  window.drawn=[];const fill=CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText=function(text,x,y,width){const m=this.getTransform(),p=m.transformPoint({x,y});window.drawn.push({text:String(text),x:p.x,y:p.y,width:width*m.a,canvasWidth:this.canvas.width,canvasHeight:this.canvas.height});return fill.apply(this,arguments);};
  window.shared=[];Object.defineProperty(navigator,'canShare',{value:()=>true});Object.defineProperty(navigator,'share',{value:async p=>{window.shared.push({text:p.text,size:p.files[0].size});}});
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text;}}});
 });
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url());if(!['app.phmcup.cz','public.heromanagementsystem.com'].includes(u.host))return route.abort();
  const q=u.searchParams,org=q.get('org')||'PHM';
  if(u.pathname==='/api/studio')return route.fulfill({json:q.has('catalog')?{organizations:['PHM','EUCHL'].map(code=>({code,slug:code.toLowerCase(),name:code,configured:true}))}:{items:[]}});
  if(u.pathname==='/api/game-day'){
   if(q.get('action')==='day')return route.fulfill({json:{org,items:cases.map((_,n)=>({...fixture(org,n),date:q.get('date')})),hasMore:false,source:'synthetic'}});
   previews++;return route.fulfill({json:fixture(org,Number(q.get('gameId').slice(0,8))-1)});
  }
  const r=await context.request.get(local+u.pathname+u.search);return route.fulfill({response:r});
 });
 const page=await context.newPage();page.on('pageerror',e=>report.errors.push(e.message));
 const ready=()=>page.waitForFunction(()=>document.querySelector('.gd-exports button:last-child')&&!document.querySelector('.gd-exports button:last-child').disabled);
 const select=async n=>{await page.evaluate(()=>{window.drawn=[];});await page.locator('.gd-list button').nth(n).click();await ready();};
 for(const origin of ['https://app.phmcup.cz','https://public.heromanagementsystem.com'])for(const org of ['PHM','EUCHL'])for(const lang of ['cs','en']){
  await page.goto(origin+'/studio/'+org.toLowerCase()+'?section=game-day&lang='+lang);await page.locator('.gd-list button').first().waitFor();await select(1);
  assert.equal(await page.locator('#gd-official-enabled').isChecked(),true);
  assert.match(await page.locator('#gd-official-referee').inputValue(),/Martin Dvořák/);
  const draws=await page.evaluate(()=>window.drawn);assert.ok(draws.some(d=>d.text==='Jan Novák'));assert.ok(draws.some(d=>d.text===(lang==='en'?'REFEREE':'ROZHODČÍ')));
  await page.locator('.gd-officials summary').click();
  await page.locator('#gd-official-referee').fill('Ruční Úprava');await ready();assert.ok((await page.evaluate(()=>window.drawn)).some(d=>d.text==='Ruční Úprava'));
  await page.getByRole('button',{name:lang==='en'?'Restore HMS values':'Obnovit hodnoty z HMS',exact:true}).click();await ready();assert.match(await page.locator('#gd-official-referee').inputValue(),/Jan Novák/);
  await page.locator('#gd-official-enabled').uncheck();await ready();assert.equal(await page.locator('#gd-official-enabled').isChecked(),false);
  await select(0);assert.equal(await page.locator('#gd-official-enabled').isChecked(),true);assert.equal(await page.locator('#gd-official-referee').inputValue(),'Jan Novák');
  await page.getByRole('button',{name:lang==='en'?'Copy text':'Kopírovat text',exact:true}).click();assert.equal(await page.evaluate(()=>window.copied),await page.locator('#gd-message').inputValue());
  await page.getByRole('button',{name:'Share to WhatsApp',exact:true}).click();assert.ok((await page.evaluate(()=>window.shared)).at(-1).size>1000);
  report.origins.push({origin,org,lang,overrideRestored:true,selectionReset:true,clipboard:true,nativeShare:true});
 }
 for(let scenario=0;scenario<cases.length;scenario++){
  await select(scenario);assert.equal(await page.locator('#gd-official-enabled').isChecked(),scenario!==5);
  for(const format of ['9:16','4:5','1:1','16:9','16:10']){
   await page.evaluate(()=>{window.drawn=[];});await page.selectOption('#gd-format',format);await ready();
   const drawn=await page.evaluate(()=>window.drawn),footer=drawn.findLast(d=>d.text==='HMS · HERO MANAGEMENT SYSTEM');
   assert.ok(footer);for(const d of drawn.filter(d=>/Jan Novák|Petr Svoboda|Martin Dvořák|Černá|Šťastná/.test(d.text))){assert.ok(d.y<footer.y);assert.ok(d.x>=0&&d.x+d.width<=d.canvasWidth);}
   const file=out+`/officials-${scenario}-${format.replace(':','x')}.png`,download=page.waitForEvent('download');await page.getByRole('button',{name:'Download PNG',exact:true}).click();await(await download).saveAs(file);
   const bytes=await readFile(file);assert.equal(bytes.subarray(1,4).toString(),'PNG');report.pngs.push({scenario,format,file,bytes:bytes.length});
  }
 }
 await select(2);for(const style of ['clean','crazy','technical','artistic','pantha']){await page.selectOption('#gd-design',style);await ready();}
 if(!await page.locator('.gd-officials').evaluate(e=>e.open))await page.locator('.gd-officials summary').click();await page.locator('#gd-official-visible-referee').uncheck();await ready();await page.locator('#gd-official-visible-timekeeper').uncheck();await ready();
 const reads=previews;await page.selectOption('#gd-format','9:16');await ready();assert.equal(previews,reads);
 await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.screenshot({path:out+'/mobile-editor.png',fullPage:true});
 assert.deepEqual(report.errors,[]);await writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify({matrix:report.origins.length,pngs:report.pngs.length,errors:report.errors,extraReadsOnRedraw:0,out}));
}finally{await browser.close();await new Promise(r=>server.close(r));}
