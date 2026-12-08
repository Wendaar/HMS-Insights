// Real handlers and PostgreSQL; synthetic sporting source and local assets.
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {server} from '../src/server.js';
import {createGameDayHandler} from '../src/web/game-day-handler.js';
import {createShortLinkHandler} from '../src/web/short-link-handler.js';
import {shortLinkStore} from '../src/infrastructure/short-link-store.js';
import {matchLinks} from '../src/app/match-links.js';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const out=process.env.STUDIO_TEST_OUTPUT||'test-output/short-links';await mkdir(out,{recursive:true});
const db=new PGlite();await db.exec(await readFile(new URL('../db/migrations/014_short_links.sql',import.meta.url),'utf8'));
const sql={query:async(t,a)=>(await db.query(t,a)).rows},store=shortLinkStore({sql});
const id=n=>`${String(n).padStart(8,'0')}-1111-4111-8111-111111111111`,env={HMS_EUCHL_ORGANIZATION_ID:id(9)};
let offline=false,previews=0;
const fixture=(org,date='2026-12-10')=>({org,gameId:id(1),date,time:'20:00',competition:'League',venue:'Arena',seasonId:id(2),groupId:id(3),phaseId:id(4),home:{id:id(5),name:'Home Team'},away:{id:id(6),name:'Away Team'},branding:{}});
const options={env,shortStore:{ensure:async(...a)=>{if(offline)throw Error('offline');return store.ensure(...a);},find:code=>store.find(code)},preview:async(org,gameId,o)=>{previews++;const p=fixture(org);return {...p,links:matchLinks(org.toLowerCase(),p,o)};},day:async(org,q)=>({org,items:[fixture(org,q.date)],hasMore:false,source:'synthetic'})};
const day=createGameDayHandler(options),redirect=createShortLinkHandler(options);
await new Promise(r=>server.listen(0,'127.0.0.1',r));const local='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:'msedge',headless:true}),report={syntheticSource:true,realHandlersAndPostgres:true,cases:[],errors:[]};
try{
 const context=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
 await context.addInitScript(()=>{
  window.shared=[];Object.defineProperty(navigator,'canShare',{value:()=>true});Object.defineProperty(navigator,'share',{value:async p=>{window.shared.push({text:p.text,size:p.files[0].size});}});
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text;}}});
 });
 const invoke=async(route,handler,query)=>{let status=200,headers={},body='';const u=new URL(route.request().url());await handler({method:route.request().method(),headers:{host:u.host},query},{setHeader:(k,v)=>{headers[k]=v;},status(c){status=c;return this;},json(v){headers['Content-Type']='application/json';body=JSON.stringify(v);},send(v){body=v;}});
  // Chromium doesn't re-intercept a fulfilled HTTP redirect's landing request.
  // Assert the real handler's 302, then navigate to a synthetic landing page
  // as a separate request, keeping all browser traffic off production.
  if(handler===redirect){assert.equal(status,302);const target=headers.Location;assert.ok(target.startsWith('/')&&!target.startsWith('//'));return route.fulfill({status:200,contentType:'text/html',body:`<script>location.replace(${JSON.stringify(target)})</script>`});}
  return route.fulfill({status,headers,body});};
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url()),q=Object.fromEntries(u.searchParams);
  if(!['app.phmcup.cz','public.heromanagementsystem.com'].includes(u.host))return route.abort();
  if(u.pathname==='/api/studio')return route.fulfill({json:q.catalog?{organizations:['PHM','EUCHL'].map(code=>({code,slug:code.toLowerCase(),name:code,configured:true}))}:{items:[]}});
  if(u.pathname==='/api/game-day')return invoke(route,day,q);
  const short=/^\/(g|c)\/(.+)$/.exec(u.pathname);if(short)return invoke(route,redirect,{...q,kind:short[1],code:short[2]});
  // Landing placeholder isolates URL/redirect behavior from live HMS reads.
  if(/^\/game-center\/[a-f0-9-]{36}$/.test(u.pathname)||/^\/team-comparison\/(phm|euchl)$/.test(u.pathname))return route.fulfill({contentType:'text/html',body:'<h1>Synthetic redirect destination</h1>'});
  return route.fulfill({response:await context.request.get(local+u.pathname+u.search)});
 });
 const page=await context.newPage();page.on('pageerror',e=>report.errors.push(e.message));const codes={};
 for(const origin of ['https://app.phmcup.cz','https://public.heromanagementsystem.com'])for(const org of ['PHM','EUCHL'])for(const lang of ['cs','en']){
  await page.goto(origin+'/studio/'+org.toLowerCase()+'?section=game-day&lang='+lang);try{await page.locator('.gd-list button').first().click({timeout:10000});}catch(error){console.log(JSON.stringify({origin,org,lang,errors:report.errors,body:(await page.locator('body').innerText()).slice(-1800)}));throw error;}await page.waitForFunction(()=>document.querySelector('.gd-exports button:last-child')&&!document.querySelector('.gd-exports button:last-child').disabled);
  const text=await page.locator('#gd-message').inputValue(),urls=text.match(/https?:\/\/[^\s]+/g).filter(u=>u.includes('/g/')||u.includes('/c/'));
  assert.equal(urls.length,2);const code=new URL(urls[0]).pathname.split('/').at(-1);if(codes[org])assert.equal(code,codes[org]);codes[org]=code;
  for(const url of urls){assert.equal(new URL(url).origin,origin);assert.equal(new URL(url).searchParams.get('lang'),lang);}
  await page.getByRole('button',{name:lang==='en'?'Copy text':'Kopírovat text',exact:true}).click();assert.equal(await page.evaluate(()=>window.copied),text);
  await page.getByRole('button',{name:'Share to WhatsApp',exact:true}).click();assert.equal((await page.evaluate(()=>window.shared)).at(-1).text,text);
  const reads=previews;await page.selectOption('#gd-format','1:1');await page.waitForFunction(()=>!document.querySelector('.gd-exports button:last-child').disabled);assert.equal(previews,reads);
  for(const [index,url]of urls.entries()){
   await page.goto(url);const target=new URL(page.url());assert.equal(target.origin,origin);assert.equal(target.searchParams.get('lang'),lang);
   if(index===0){assert.equal(target.pathname,'/game-center/'+id(1));assert.equal(target.searchParams.get('org'),org.toLowerCase());}
   else{assert.equal(target.pathname,'/team-comparison/'+org.toLowerCase());for(const [k,n]of [['seasonId',2],['groupId',3],['phaseId',4],['left',5],['right',6]])assert.equal(target.searchParams.get(k),id(n));}
  }
  report.cases.push({origin,org,lang,code,copy:true,nativeShare:true,redirects:true});
 }
 assert.notEqual(codes.PHM,codes.EUCHL);assert.equal((await db.query('select count(*)::int as n from hms_short_links')).rows[0].n,2);
 offline=true;await page.goto('https://public.heromanagementsystem.com/studio/euchl?section=game-day&lang=en');await page.locator('.gd-list button').first().click();await page.waitForFunction(()=>document.querySelector('#gd-message').value.includes('/game-center/'));const fallback=await page.locator('#gd-message').inputValue();assert.match(fallback,/https:\/\/public.heromanagementsystem.com\/game-center\//);assert.match(fallback,/https:\/\/public.heromanagementsystem.com\/team-comparison\/euchl/);
 await page.screenshot({path:out+'/fallback.png',fullPage:true});assert.deepEqual(report.errors,[]);report.records=2;report.fallback=true;await writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify({matrix:report.cases.length,records:2,fallback:true,errors:report.errors,out}));
}finally{await browser.close();await db.close();await new Promise(r=>server.close(r));}
