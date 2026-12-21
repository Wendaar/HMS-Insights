import test from 'node:test';
import assert from 'node:assert/strict';
import {createImageLoader} from '../public/image-loader.js';
const source='https://prod-hms-wootera.s3.eu-central-1.amazonaws.com/player_[size]';
const image=()=>new Response(new Uint8Array([137,80,78,71,13,10,26,10]),{headers:{'content-type':'image/png'}});
const bitmap=()=>({width:10,height:20,closed:false,close(){this.closed=true;}});
const options={origin:()=> 'https://app.phmcup.cz',decode:async()=>bitmap()};
test('20 consumers share bytes but own distinct closeable bitmaps; warm render avoids fetch',async()=>{
  let calls=0,release;const gate=new Promise(r=>release=r),loader=createImageLoader({...options,fetchImpl:async(url,o)=>{calls++;assert.ok(url.startsWith('/api/studio-image?'));assert.ok(url.includes('cropped_md'));assert.equal(o.credentials,'same-origin');await gate;return image();}});
  const work=Array.from({length:20},()=>loader.load(source,{scope:'PHM'}));release();const values=await Promise.all(work);assert.equal(calls,1);assert.equal(new Set(values).size,20);values[0].close();assert.equal(values[1].closed,false);values.slice(1).forEach(i=>i.close());
  (await loader.load(source,{scope:'PHM'})).close();assert.equal(calls,1);assert.equal(loader.snapshot().counts.coalesced,19);assert.equal(loader.snapshot().active,0);
});
test('failure cooldown expires, Retry-After counts down and 429 cannot be bypassed',async()=>{
  for(const [status,seconds]of [[403,15],[404,60],[429,30],[502,15],[503,15]]){
    let now=0,calls=0;const loader=createImageLoader({...options,now:()=>now,fetchImpl:async()=>++calls===1?new Response(null,{status}):image()});
    await assert.rejects(loader.load(source));now=1001;await assert.rejects(loader.load(source),e=>e.retryAfter===seconds-1);assert.equal(calls,1);
    if(status===429){await assert.rejects(loader.load(source,{refresh:true}));assert.equal(calls,1);}
    now=seconds*1000;(await loader.load(source)).close();assert.equal(calls,2);
  }
});
test('explicit refresh bypasses old blobs and missing errors, with fresh transport and no stale-flight overwrite',async()=>{
  let calls=0,release;const gate=new Promise(r=>release=r),loader=createImageLoader({...options,fetchImpl:async(url,o)=>{if(++calls===1){await gate;return new Response(null,{status:404});}assert.match(url,/refresh=1/);assert.equal(o.cache,'no-store');return image();}});
  const old=loader.load(source);const oldCheck=assert.rejects(old);(await loader.load(source,{refresh:true})).close();release();await oldCheck;(await loader.load(source)).close();assert.equal(calls,2);
  const retry=createImageLoader({...options,fetchImpl:async()=>++calls===3?new Response(null,{status:404}):image()});await assert.rejects(retry.load(source));(await retry.load(source,{refresh:true})).close();
});
test('scope and origin isolate cached state, while new upload content is immediately loadable',async()=>{
  let calls=0,domain='https://app.phmcup.cz';const loader=createImageLoader({...options,origin:()=>domain,fetchImpl:async()=>{calls++;return image();}});
  for(const scope of ['PHM','EUCHL','BNHLH','YHG'])(await loader.load(source,{scope})).close();assert.equal(calls,4);
  domain='https://public.heromanagementsystem.com';(await loader.load(source,{scope:'PHM'})).close();assert.equal(calls,5);
  for(const url of ['data:image/png;base64,AAA=','data:image/png;base64,AAB='])(await loader.load(url,{scope:'PHM'})).close();assert.equal(calls,7);
});
test('entry and byte budgets bound LRU, expiry and clear prevent old work from repopulating',async()=>{
  let now=0,calls=0;const loader=createImageLoader({...options,maxEntries:2,maxBytes:2000,now:()=>now,fetchImpl:async()=>{calls++;return image();}});
  for(const suffix of ['a','b','a','c','b'])(await loader.load('https://images.example/'+suffix)).close();assert.equal(calls,4);assert.ok(loader.snapshot().bytes<=2000);assert.equal(loader.snapshot().entries,2);
  now=15001;(await loader.load('https://images.example/c')).close();assert.equal(calls,5);assert.equal(loader.snapshot().entries,1);loader.clear();assert.equal(loader.snapshot().bytes,0);
  let release;const gate=new Promise(r=>release=r),late=createImageLoader({...options,fetchImpl:async()=>{await gate;return image();}});const old=late.load(source);late.clear();release();(await old).close();assert.equal(late.snapshot().entries,0);
});
test('external/local uploads retain CORS/credential rules; no-store success is not retained',async()=>{
  const seen=[],loader=createImageLoader({...options,fetchImpl:async(url,o)=>{seen.push([url,o]);return new Response(new Uint8Array([1]),{headers:{'content-type':'image/png','cache-control':'no-store'}});}});
  for(const url of ['https://images.example/logo','data:image/png;base64,AA==',source]){(await loader.load(url)).close();assert.equal(seen.at(-1)[1].mode,'cors');assert.equal(seen.at(-1)[1].credentials,url===source?'same-origin':'omit');}
  assert.equal(loader.snapshot().entries,0);await assert.rejects(loader.load('http://127.0.0.1/'));assert.equal(seen.length,3);
});
test('oversize streams are cancelled; raster decode and pixel failures recover without repeated fetches',async()=>{
  let cancel=0;const tooBig=createImageLoader({...options,fetchImpl:async()=>new Response(new ReadableStream({pull(c){c.enqueue(new Uint8Array(8*1024*1024+1));},cancel(){cancel++;}}),{headers:{'content-type':'image/png'}})});
  await assert.rejects(tooBig.load(source),e=>e.code==='too_large');assert.equal(cancel,1);
  let calls=0,now=0;const huge=bitmap(),loader=createImageLoader({...options,now:()=>now,fetchImpl:async()=>{calls++;return image();},decode:async()=>calls===1?Object.assign(huge,{width:40000001,height:1}):bitmap()});
  await assert.rejects(loader.load(source),e=>e.code==='too_many_pixels');assert.equal(huge.closed,true);await assert.rejects(loader.load(source));assert.equal(calls,1);now=15001;(await loader.load(source)).close();assert.equal(calls,2);
});
test('capacity rejects extra distinct work but coalesces same key; cleanup and observer failures are safe',async()=>{
  let release,calls=0;const gate=new Promise(r=>release=r),loader=createImageLoader({...options,onEvent(){throw Error();},fetchImpl:async()=>{calls++;await gate;return image();}});
  const work=Array.from({length:16},(_,i)=>loader.load('https://images.example/'+i));await assert.rejects(loader.load('https://images.example/17'),e=>e.code==='busy');const joined=loader.load('https://images.example/0');release();const values=await Promise.all([...work,joined]);values.forEach(i=>i.close());assert.equal(calls,16);assert.equal(loader.snapshot().active,0);
});
test('a late decode failure cannot replace a newer explicit refresh result',async()=>{
  let release,decodes=0,calls=0;const gate=new Promise(r=>release=r),loader=createImageLoader({...options,fetchImpl:async()=>{calls++;return image();},decode:async()=>{if(++decodes===1){await gate;throw Error('old decode');}return bitmap();}});
  const old=loader.load(source);const checked=assert.rejects(old,e=>e.code==='decode');
  // Wait until the old Blob is cached and its decode is in flight.
  while(decodes===0)await new Promise(r=>setImmediate(r));
  (await loader.load(source,{refresh:true})).close();release();await checked;(await loader.load(source)).close();assert.equal(calls,2);assert.equal(decodes,3);
});
test('decode exceptions are short negative states, not permanent null or repeated source fetches',async()=>{
  let now=0,calls=0;const loader=createImageLoader({...options,now:()=>now,fetchImpl:async()=>{calls++;return image();},decode:async()=>{if(calls===1)throw Error('bad raster');return bitmap();}});
  await assert.rejects(loader.load(source),e=>e.code==='decode');
  for(let i=0;i<100;i++)await assert.rejects(loader.load(source),e=>e.code==='decode');
  assert.equal(calls,1);now=15001;(await loader.load(source)).close();assert.equal(calls,2);
});
test('upstream Age and shorter max-age do not acquire a fresh 15-second browser lifetime',async()=>{
  let now=0,calls=0;const loader=createImageLoader({...options,now:()=>now,fetchImpl:async()=>{calls++;return new Response(new Uint8Array([1]),{headers:{'content-type':'image/png','cache-control':'public, max-age=5',age:'4'}});}});
  (await loader.load(source)).close();now=999;(await loader.load(source)).close();assert.equal(calls,1);now=1000;(await loader.load(source)).close();assert.equal(calls,2);
});

test('the pilot always uses a separate success cache identity from legacy consumers',async()=>{
  const loader=createImageLoader({...options,fetchImpl:async url=>{assert.equal(new URL(url,'https://example.test').searchParams.get('policy'),'studio-v1');return image();}});
  (await loader.load(source)).close();(await loader.load(source,{refresh:true})).close();
});

test('new URL is immediately fresh; same URL uses bounded bytes until explicit refresh or expiry',async()=>{
  let value=1,now=0;const loader=createImageLoader({...options,now:()=>now,fetchImpl:async()=>new Response(new Uint8Array([value]),{headers:{'content-type':'image/png'}}),decode:async blob=>Object.assign(bitmap(),{marker:new Uint8Array(await blob.arrayBuffer())[0]})});
  const read=async(url=source,refresh=false)=>{const b=await loader.load(url,{scope:'PHM',refresh});const marker=b.marker;b.close();return marker;};
  assert.equal(await read(),1);value=2;assert.equal(await read(),1);assert.equal(await read(source+'new'),2);assert.equal(await read(source,true),2);value=3;now=15001;assert.equal(await read(),3);
});
