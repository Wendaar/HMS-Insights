import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {createPlayerPreview} from './preview-player-universe.mjs';
const playwright=process.argv[2]?pathToFileURL(process.argv[2]).href:process.env.PLAYWRIGHT_MODULE??'playwright';
const {chromium}=await import(playwright),preview=await createPlayerPreview();
await new Promise(r=>preview.server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+preview.server.address().port;
const browser=await chromium.launch({channel:'msedge',headless:true}),page=await browser.newPage({viewport:{width:1440,height:1100}}),errors=[],requests=[];
await page.addInitScript(()=>{new PerformanceObserver(list=>{window.__playerLCP=list.getEntries().at(-1)?.startTime;}).observe({type:'largest-contentful-paint',buffered:true});});let mobileLcp=null;
page.setDefaultTimeout(10000);page.setDefaultNavigationTimeout(15000);
page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().includes('/api/players?'))requests.push(r.url());});
await mkdir('artifacts/player-universe',{recursive:true});
const path='/players/phm/'+preview.id(50);
try{
 await page.goto(base+path);await page.locator('.pu-table-wrap tbody tr').first().waitFor();await page.locator('[data-pu-games] tbody tr').first().waitFor();
 assert.match(await page.locator('h1').innerText(),/Hokejista/i);assert.equal(await page.locator('[data-pu-games] tbody tr').count(),20);assert.equal(requests.length,2);
 await page.getByRole('button',{name:'Načíst další zápasy'}).click();await page.waitForFunction(()=>document.querySelectorAll('[data-pu-games] tbody tr').length===27);
 await page.selectOption('[data-context="seasonId"]',preview.id(10));await page.waitForFunction(()=>document.querySelector('[data-pu-games] tbody tr')&&document.querySelectorAll('[data-pu-games] tbody tr').length===20);
 await page.selectOption('[data-context="teamId"]',preview.id(20));await page.waitForFunction(()=>document.querySelector('[data-pu-games] tbody tr'));
 await page.getByRole('button',{name:'EN',exact:true}).click();await page.getByRole('heading',{name:'Game log',exact:true}).waitFor();await page.locator('.pu-stat').first().waitFor();assert.equal(await page.locator('.pu-stat').count(),4);
 await page.screenshot({path:'artifacts/player-universe/synthetic-skater-desktop.png',fullPage:true});
 await page.goto(base+'/players/phm/'+preview.id(51)+'?role=goalie&lang=en');await page.locator('[data-pu-games] tbody tr').waitFor();assert.match(await page.locator('.pu-footnote').first().innerText(),/not a verified appearance/);await page.screenshot({path:'artifacts/player-universe/goalie-desktop.png',fullPage:true});
 await page.goto(base+'/players/phm/'+preview.id(52));await page.locator('.pu-stat dd').first().waitFor();assert.equal((await page.locator('.pu-stat dd').allTextContents()).filter(v=>v==='—').length,3);
 await page.goto(base+'/players/euchl/'+preview.id(50));await page.locator('.pu-state h2').waitFor();assert.match(await page.locator('.pu-state').innerText(),/není zveřejněný/);
 // Public report-based player when read-only evidence was collected beforehand.
 const real='c9f99bc0-2cda-439f-bc0d-59382b9e32e0';
 const realGoalie='25c82648-6b07-466c-beb3-37893e33a808';if(await preview.repo.state(preview.id(1),realGoalie)){await page.goto(base+'/players/phm/'+realGoalie+'?lang=en');await page.locator('.pu-portrait').waitFor();await page.waitForFunction(()=>document.querySelector('.pu-portrait')?.naturalWidth>0);await page.locator('[data-pu-games] tbody tr').first().waitFor();assert.match(await page.locator('.pu-identity>.pu-kicker').innerText(),/GOALIE/);await page.screenshot({path:'artifacts/player-universe/public-goalie-desktop.png',fullPage:true});}
 const available=await preview.repo.state(preview.id(1),real);
 if(available){
  await page.goto(base+'/players/phm/'+real);await page.locator('.pu-portrait').waitFor();await page.waitForFunction(()=>{const img=document.querySelector('.pu-portrait');return img.complete&&img.naturalWidth>0;});await page.locator('[data-pu-games] tbody tr').first().waitFor();
  await page.screenshot({path:'artifacts/player-universe/public-skater-desktop.png',fullPage:true});
  await page.setViewportSize({width:390,height:844});const cdp=await page.context().newCDPSession(page);await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:80,downloadThroughput:500000,uploadThroughput:125000});await page.reload();await page.locator('[data-pu-games] tbody tr').first().waitFor();await page.waitForFunction(()=>document.querySelector('.pu-portrait')?.naturalWidth>0);await page.evaluate(()=>document.fonts.ready);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));mobileLcp=await page.evaluate(()=>window.__playerLCP);await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});await page.screenshot({path:'artifacts/player-universe/public-skater-mobile.png',fullPage:true});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }else await page.goto(base+path);
 await page.setViewportSize({width:360,height:800});await page.goto(base+path);await page.locator('.pu-stat dd').first().waitFor();await page.screenshot({path:'artifacts/player-universe/fallback-mobile.png',fullPage:true});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.setViewportSize({width:1280,height:1000});await page.goto(base+'/widgets/player-profile/phm?widgetInstanceId=player-demo&playerId='+preview.id(50));await page.locator('[data-pu-games] tbody tr').first().waitFor();
 assert.match(await page.locator('h1').innerText(),/Hokejista/i);
 await page.goto(base+'/control/apps/public-portal?org=phm');await page.locator('#secret').fill('test-only');await page.locator('#load').click();await page.locator('#editor:not([hidden])').waitFor();
 assert.equal(await page.locator('.profile-widget-editor').count(),1);await page.locator('[data-player-search]').fill('Št');await page.locator('[data-find]').click();await page.getByRole('button',{name:'Štěpán Hokejista',exact:true}).first().click();
 await page.locator('#save').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Koncept uložen'));await page.locator('#preview').click();await page.locator('#preview-root .pu-stat dd').first().waitFor();
 await page.locator('#publish').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Portál zveřejněn'));
 await page.goto(base+'/control/apps/player-profiles?org=phm');await page.locator('[name=secret]').fill('test-only');await page.locator('[name=q]').fill('Neveřejný');await page.locator('[data-search] button').click();await page.locator('[data-player]').waitFor();
 await page.locator('[data-publish]').click();assert.match(await page.locator('[data-status]').innerText(),/výslovné/);await page.locator('[data-approval]').check();await page.locator('[data-publish]').click();await page.locator('[data-hide]').waitFor();await page.locator('[data-hide]').click();await page.waitForFunction(()=>!document.querySelector('[data-hide]'));
 const blocked=await page.request.get(base+'/api/admin/import-game');assert.equal(blocked.status(),404);
 assert.deepEqual(errors,[]);await writeFile('artifacts/player-universe/browser-results.json',JSON.stringify({passed:true,errors,initialDataRequests:2,scenarios:['career','season','transfer','pagination','goalie','sparse','missing photo','foreign org','CS/EN','360px','390px','desktop','widget standalone','builder save/preview/publish','explicit publication/revocation'],realPublicReports:!!available,mobileLcpMs:mobileLcp,mobileNetwork:'4 Mbps down / 1 Mbps up / 80ms RTT; browser cache warm; no CPU throttling'},null,2));
 console.log('Player Universe browser checks passed; screenshots in artifacts/player-universe');
}catch(e){await page.screenshot({path:'artifacts/player-universe/failure.png',fullPage:true});console.log((await page.locator('body').innerText()).slice(0,5000));throw e;}finally{await browser.close();await preview.close();}
