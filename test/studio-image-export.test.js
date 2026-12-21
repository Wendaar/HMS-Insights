import test from 'node:test';
import assert from 'node:assert/strict';
import {renderGraphic,loadImage,designs,fonts} from '../public/studio/graphics.js';
const url='https://prod-hms-wootera.s3.eu-central-1.amazonaws.com/shared';
const fixture=()=>({gameId:'game',org:'EUCHL',status:'FINISHED',playedOn:'2026-12-21',home:{id:'home',name:'Domácí Žluťoučký',score:4,logoUrl:url},away:{id:'away',name:'Hosté',score:2,logoUrl:url},competition:'Liga',group:'Skupina',phase:'Fáze',organizationLogoUrl:url,competitionLogoUrl:url,groupLogoUrl:url,phaseLogoUrl:url,players:[{id:'p',teamId:'home',name:'Adam Černý',imageUrl:url,goals:3,points:4}],goalies:[],timeline:{coverage:'matches-result',periodScores:[{period:1,home:1,away:1}]}});
function environment(t){
  const before=globalThis.document;globalThis.document={fonts:{load:async()=>[{}],ready:Promise.resolve()}};t.after(()=>{globalThis.document=before;});
  const canvas={width:0,height:0};const ctx=new Proxy({canvas,measureText:text=>({width:String(text).length*8}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),drawImage(image){assert.equal(image.closed,false);}}, {get:(target,key)=>key in target?target[key]:()=>{}});canvas.getContext=()=>ctx;return canvas;
}
const image=()=>({width:50,height:50,closed:false,close(){assert.equal(this.closed,false);this.closed=true;}});
test('all Studio designs, formats and fonts render with independently owned images and unchanged templates',async t=>{
  const canvas=environment(t),pictures=[],seen=[];
  const loader={async load(_url,opts){seen.push(opts);const p=image();pictures.push(p);return p;}};
  for(const design of designs)for(const format of ['1:1','9:16'])for(const font of fonts){
    await renderGraphic(canvas,fixture(),{id:'final',heading:'KONEČNÝ VÝSLEDEK'},{design,format,font,lang:'cs'},null,{imageLoader:loader});
    assert.equal(canvas.width,1080);assert.equal(canvas.height,format==='1:1'?1080:1920);
  }
  assert.ok(pictures.length>100);assert.ok(pictures.every(p=>p.closed));assert.ok(seen.every(o=>o.scope==='EUCHL'));
});
test('optional HMS portrait failure yields warnings and valid graphic; explicit overrides remain required',async t=>{
  const canvas=environment(t),game=fixture(),insight={gameId:'game',type:'HATTRICK',playerId:'p',teamId:'home'},settings={design:'clean',format:'1:1',font:fonts[0]};let calls=0;
  const loader={async load(){calls++;throw Error('offline');}};
  const warnings=await renderGraphic(canvas,game,{},settings,insight,{imageLoader:loader});assert.ok(warnings.some(w=>w.includes('Fotografie')));assert.equal(canvas.width,1080);
  await assert.rejects(renderGraphic(canvas,game,{}, {...settings,playerPhoto:url},insight,{imageLoader:loader}));
  for(const key of ['background','partnerLogo'])await assert.rejects(renderGraphic(canvas,game,{}, {...settings,[key]:url},null,{imageLoader:loader}));
  assert.ok(calls>0);
});
test('required-asset rejection waits for other loads and closes every successful bitmap',async t=>{
  const canvas=environment(t),pictures=[];
  const loader={async load(src){if(src.endsWith('/broken'))throw Error('broken');await Promise.resolve();const p=image();pictures.push(p);return p;}};
  await assert.rejects(renderGraphic(canvas,fixture(),{id:'final'},{design:'clean',format:'1:1',font:fonts[0],background:url+'/broken'},null,{imageLoader:loader}));
  assert.ok(pictures.length>=2);assert.ok(pictures.every(p=>p.closed));
});
test('existing refresh is propagated to image requests without a new asset refresh API',async t=>{
  const canvas=environment(t),seen=[];const loader={async load(_url,opts){seen.push(opts);return image();}};
  await renderGraphic(canvas,fixture(),{id:'period-1'},{design:'clean',format:'1:1',font:fonts[0]},null,{imageLoader:loader,refreshImages:true});assert.ok(seen.every(o=>o.refresh));
  assert.equal(await loadImage(url,{loader:{load:async()=>{throw Error();}}}),null);
  await assert.rejects(loadImage(url,{required:true,loader:{load:async()=>{throw Error();}}}));
});
