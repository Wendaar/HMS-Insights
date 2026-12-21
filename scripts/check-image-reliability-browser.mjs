// Optional real-browser acceptance, no production requests. Existing Playwright
// ESM module path is supplied by the caller; no dependency/service is installed.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createStudioImageHandler} from '../src/web/studio-image-handler.js';
const [playwrightModule,output='artifacts/image-reliability-v1/browser']=process.argv.slice(2);
if(!playwrightModule)throw Error('Pass path to existing Playwright ESM module');
const {chromium}=await import(pathToFileURL(resolve(playwrightModule)).href);
const root=resolve('public'),source='https://prod-hms-wootera.s3.eu-central-1.amazonaws.com/';
const calls={},errors=[];let png,browser,broken=true;
const game={gameId:'f6321894-98ca-11f1-8bdf-ef2495d048f3',org:'PHM',status:'FINISHED',playedOn:'2026-12-21',competition:'Test League',group:'Test Group',phase:'Final',home:{id:'home',name:'HC Domácí',score:4,logoUrl:source+'logo'},away:{id:'away',name:'HC Hosté',score:2,logoUrl:source+'logo'},players:[{id:'player',teamId:'home',name:'Adam Černý',goals:3,points:3,imageUrl:source+'broken'}],goalies:[],timeline:{coverage:'matches-result',periodScores:[{period:1,home:1,away:1},{period:2,home:2,away:0},{period:3,home:1,away:1}]},priklepy:[{id:'hat',type:'HATTRICK',playerId:'player',teamId:'home',title:'Hattrick',text:'Test',facts:{goals:3}}],readAt:'2026-12-21T12:00Z',source:'synthetic-local-fixture'};
const imageHandler=createStudioImageHandler({logger:null,fetchImpl:async url=>{const key=url.pathname;calls[key]=(calls[key]??0)+1;return broken&&key==='/broken'?new Response(null,{status:404}):new Response(png,{headers:{'content-type':'image/png'}});}});
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost');
    res.status=c=>{res.statusCode=c;return res;};res.json=body=>{res.setHeader('content-type','application/json');res.end(JSON.stringify(body));};res.send=body=>res.end(body);
    if(url.pathname==='/api/studio-image'){req.query=Object.fromEntries(url.searchParams);return await imageHandler(req,res);}
    if(url.pathname==='/api/studio'){
      const q=url.searchParams;
      if(q.has('catalog'))return res.json({organizations:[{code:'PHM',slug:'phm',name:'PHM',configured:true},{code:'EUCHL',slug:'euchl',name:'EUCHL',configured:false}]});
      if(q.has('gameId'))return res.json(game);
      return res.json({items:[{gameId:game.gameId,playedOn:game.playedOn,status:'FINISHED',home:game.home,away:game.away}],from:game.playedOn,to:game.playedOn,source:'synthetic-local-fixture',hasMore:false});
    }
    if(url.pathname==='/api/sponsors')return res.json({org:'PHM',organization:'PHM',items:[],teams:[]});
    if(url.pathname.startsWith('/api/'))return res.status(404).json({error:'Not provided by fixture'});
    const name=url.pathname.startsWith('/studio')&&!extname(url.pathname)?'/studio/index.html':url.pathname;
    const file=resolve(root,'.'+decodeURIComponent(name));if(!file.startsWith(root+sep))return res.status(400).send('Invalid path');
    const bytes=await readFile(file);res.setHeader('content-type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.otf':'font/otf','.svg':'image/svg+xml','.webp':'image/webp'})[extname(file)]??'application/octet-stream');res.send(bytes);
  }catch{res.statusCode=404;res.end();}
});
await mkdir(output,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{
  browser=await chromium.launch({channel:'msedge',headless:true});const context=await browser.newContext({acceptDownloads:true,viewport:{width:1440,height:1100}}),page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  const data=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=32;canvas.height=32;const c=canvas.getContext('2d');c.fillStyle='#ff0000';c.fillRect(0,0,32,32);return canvas.toDataURL();});png=Buffer.from(data.split(',')[1],'base64');
  // Block every non-local connection except explicitly fulfilled synthetic CORS.
  await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.fulfill({status:503,headers:{'access-control-allow-origin':'*'},body:'synthetic outage'}));
  const base=`http://127.0.0.1:${server.address().port}`;await page.goto(base+'/studio/phm');await page.locator('.match').first().click();
  const ready=()=>page.waitForFunction(()=>!document.querySelector('#download').disabled);await ready();
  const exports=[];
  for(const design of ['clean','crazy','artistic','technical','pantha'])for(const format of ['1:1','9:16']){
    await page.selectOption('#design',design);await page.selectOption('#format',format);await ready();
    const wait=page.waitForEvent('download');await page.click('#download');const download=await wait,path=resolve(output,`${design}-${format.replace(':','x')}.png`);await download.saveAs(path);
    const bytes=await readFile(path);assert.equal(bytes.subarray(1,4).toString(),'PNG');assert.equal(bytes.readUInt32BE(16),1080);assert.equal(bytes.readUInt32BE(20),format==='1:1'?1080:1920);assert.ok(bytes.length>10000);exports.push({design,format,bytes:bytes.length});
  }
  await page.selectOption('#template','period-2');await ready();
  await page.selectOption('#template','moment-hat');await page.waitForFunction(()=>document.querySelector('#availability').textContent.includes('Uložený výkon'));await ready();assert.match(await page.locator('#warnings').textContent(),/Fotografie/);assert.equal(calls['/broken'],1);
  for(const selector of ['#playerUpload','#partnerUpload','#upload']){await page.setInputFiles(selector,{name:'synthetic.png',mimeType:'image/png',buffer:png});await ready();}
  await page.click('#clearPlayer');await ready();assert.equal(calls['/broken'],1);
  // Existing data refresh now reaches the proxy and immediately bypasses missing.
  broken=false;await page.click('#refresh');await ready();assert.equal(await page.locator('#template').inputValue(),'moment-hat');assert.ok(calls['/broken']>=2);
  await page.fill('#background','https://synthetic.example/required.png');await page.locator('#background').dispatchEvent('change');await page.waitForFunction(()=>document.querySelector('#warnings').textContent.includes('CORS'));assert.equal(await page.locator('#download').isDisabled(),true);
  await page.click('#clearBackground');await ready();await page.screenshot({path:resolve(output,'studio-desktop.png'),fullPage:true});
  const repeated=await page.evaluate(async source=>{const {createImageLoader}=await import('/image-loader.js');const loader=createImageLoader();for(let i=0;i<100;i++){const image=await loader.load(source+'repeat',{scope:'PHM'});image.close();}return loader.snapshot();},source);assert.equal(calls['/repeat'],1);assert.equal(repeated.counts.hit,99);
  assert.deepEqual(errors,[]);const result={synthetic:true,productionRequests:0,productionWrites:0,exports,calls,repeated,pageErrors:errors,checks:['five designs x two formats produce PNG','period and HATTRICK templates','optional portrait warning with export','player/partner/background uploads','required asset blocks export and clear recovers','existing refresh bypasses missing image','100 repeated images use one fetch']};
  await writeFile(resolve(output,'results.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
