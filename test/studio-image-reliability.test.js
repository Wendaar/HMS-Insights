import test from 'node:test';
import assert from 'node:assert/strict';
import {createStudioImageHandler} from '../src/web/studio-image-handler.js';
const host='https://prod-hms-wootera.s3.eu-central-1.amazonaws.com';
const png=Buffer.from([137,80,78,71,13,10,26,10,1]);
const req=(name='photo',refresh=false,domain='app.phmcup.cz')=>({method:'GET',headers:{host:domain},query:{url:host+'/'+name,...(refresh?{refresh:'1'}:{})}});
function res(){return {headers:{},setHeader(k,v){this.headers[k]=v;},status(c){this.code=c;return this;},json(body){this.body=body;},send(body){this.body=body;}};}
async function call(h,r=req()){const out=res();await h(r,out);return out;}
function gate(){let release;const promise=new Promise(r=>release=r);return {promise,release};}
const opts={logger:null};
test('20 concurrent identical successes share one fetch; no retained server bytes and short HTTP cache',async()=>{
  let calls=0;const g=gate(),h=createStudioImageHandler({...opts,fetchImpl:async()=>{calls++;await g.promise;return new Response(png);}});
  const all=Array.from({length:20},()=>call(h));assert.equal(calls,1);g.release();const results=await Promise.all(all);
  for(const r of results){assert.equal(r.code,200);assert.deepEqual(r.body,png);assert.equal(r.headers['Cache-Control'],'public, max-age=3600, s-maxage=86400');}
  assert.equal(h.diagnostics().counts.coalesced,19);assert.equal(h.diagnostics().bytes,png.length);assert.deepEqual(h.cacheState(),{active:0,pending:0,cooldowns:0});
  await call(h);assert.equal(calls,2);
});
test('missing/forbidden/transient/rate limit cooldowns suppress retries then recover without timers',async()=>{
  for(const [status,seconds]of [[404,60],[403,15],[429,30],[502,15],[503,15]]){
    let now=0,calls=0;const g=gate(),h=createStudioImageHandler({...opts,now:()=>now,fetchImpl:async()=>{calls++;await g.promise;return calls===1?new Response(null,{status}):new Response(png);}});
    const all=Array.from({length:20},()=>call(h));g.release();const results=await Promise.all(all);assert.equal(calls,1);assert.ok(results.every(r=>r.code!==200));assert.equal(h.diagnostics().counts.upstream_failure,1);assert.equal(h.diagnostics().counts.failure,20);
    now=1001;const cooled=await call(h);assert.equal(calls,1);assert.equal(cooled.headers['Retry-After'],String(seconds-1));
    now=seconds*1000;assert.equal((await call(h)).code,200);assert.equal(calls,2);assert.equal(h.cacheState().cooldowns,0);
  }
});
test('explicit refresh bypasses missing cooldown immediately; rate limit still honors Retry-After',async()=>{
  let calls=0;const h=createStudioImageHandler({...opts,fetchImpl:async(_url,options)=>{calls++;if(calls===1)return new Response(null,{status:404});assert.equal(options.cache,'no-store');return new Response(png);}});
  await call(h);const fresh=await call(h,req('photo',true));assert.equal(fresh.code,200);assert.equal(fresh.headers['Cache-Control'],'no-store');assert.equal(calls,2);
  let throttled=0;const limited=createStudioImageHandler({...opts,fetchImpl:async()=>{throttled++;return new Response(null,{status:429,headers:{'retry-after':'120'}});}});
  await call(limited);await call(limited,req('photo',true));assert.equal(throttled,1);
});
test('refresh does not join older ordinary flight and old failure cannot poison the fresh result',async()=>{
  let calls=0;const g=gate(),h=createStudioImageHandler({...opts,fetchImpl:async()=>{if(++calls===1){await g.promise;return new Response(null,{status:404});}return new Response(png);}});
  const old=call(h);assert.equal((await call(h,req('photo',true))).code,200);g.release();await old;
  assert.equal(h.cacheState().cooldowns,0);assert.equal((await call(h)).code,200);assert.equal(calls,3);
});
test('distinct sources/domains remain separate and capacity is released after failures',async()=>{
  const g=gate();let calls=0;const h=createStudioImageHandler({...opts,fetchImpl:async()=>{calls++;await g.promise;return new Response(png);}});
  const pending=Array.from({length:16},(_,i)=>call(h,req('asset-'+i)));
  assert.equal((await call(h,req('extra'))).body.code,'busy');assert.equal(calls,16);g.release();await Promise.all(pending);assert.equal((await call(h,req('extra'))).code,200);
  await call(h,req('extra',false,'public.heromanagementsystem.com'));assert.equal(calls,18);assert.equal(h.cacheState().active,0);
});
test('negative metadata is bounded with LRU eviction and expiry; host values cannot leak bytes',async()=>{
  let calls=0,now=0;const h=createStudioImageHandler({...opts,maxFailures:2,now:()=>now,fetchImpl:async()=>{calls++;return new Response(null,{status:404});}});
  await call(h,req('a'));await call(h,req('b'));await call(h,req('a'));await call(h,req('c'));assert.equal(h.cacheState().cooldowns,2);
  await call(h,req('b'));assert.equal(calls,4);now=60001;await call(h,req('d'));assert.equal(h.cacheState().cooldowns,1);
});
test('stream overflow cancels body; timed out readers/fetches free slots and do not cache bytes',async()=>{
  let cancelled=0;const stream=new ReadableStream({pull(c){c.enqueue(new Uint8Array(8*1024*1024+1));},cancel(){cancelled++;}});
  const large=createStudioImageHandler({...opts,fetchImpl:async()=>new Response(stream)});assert.equal((await call(large)).body.code,'too_large');assert.equal(cancelled,1);assert.equal(large.cacheState().active,0);
  const h=createStudioImageHandler({...opts,timeoutMs:5,fetchImpl:async(_url,{signal})=>new Promise((resolve,reject)=>{signal.addEventListener('abort',()=>reject(signal.reason),{once:true});})});
  // Keep the event loop alive: AbortSignal.timeout itself is unref'ed in Node.
  const alive=setTimeout(()=>{},1000);try{const r=await call(h);assert.equal(r.code,504);assert.equal(h.cacheState().active,0);}finally{clearTimeout(alive);}
});
test('disconnecting one waiter does not abort shared work needed by another',async()=>{
  const g=gate();let signal;const h=createStudioImageHandler({...opts,fetchImpl:async(_url,o)=>{signal=o.signal;await g.promise;return new Response(png);}});
  const controller=new AbortController(),a=call(h,{...req(),signal:controller.signal}),b=call(h);controller.abort();assert.equal(signal.aborted,false);g.release();assert.equal((await b).code,200);await a;
});

test('pilot success cache has a distinct URL policy; legacy, unknown policy, errors and refresh remain independent',async()=>{
  const h=createStudioImageHandler({...opts,fetchImpl:async url=>url.pathname==='/absent'?new Response(null,{status:404}):new Response(png)});
  for(const [policy,expected]of [[undefined,'public, max-age=3600, s-maxage=86400'],['unknown','public, max-age=3600, s-maxage=86400'],['studio-v1','public, max-age=15, s-maxage=15']]){
    const request=req();if(policy)request.query.policy=policy;
    assert.equal((await call(h,request)).headers['Cache-Control'],expected);
    request.query.refresh='1';assert.equal((await call(h,request)).headers['Cache-Control'],'no-store');
    request.query.url=host+'/absent';assert.equal((await call(h,request)).headers['Cache-Control'],'no-store');
  }
});

test('buffered responses stay within Vercel payload budget; declared and streamed oversize cancel safely',async()=>{
  const limit=4*1024*1024;let cancelled=0;
  const good=Buffer.alloc(limit);png.copy(good);
  const h=createStudioImageHandler({...opts,fetchImpl:async url=>{
    if(url.pathname==='/declared')return new Response(new ReadableStream({cancel(){cancelled++;}}),{headers:{'content-length':String(limit+1)}});
    if(url.pathname==='/streamed')return new Response(new ReadableStream({start(c){c.enqueue(Buffer.alloc(limit+1));},cancel(){cancelled++;}}));
    return new Response(good);
  }});
  assert.equal((await call(h,req('boundary'))).body.length,limit);
  for(const name of ['declared','streamed']){const r=await call(h,req(name));assert.equal(r.body.code,'too_large');assert.equal(r.headers['Cache-Control'],'no-store');}
  assert.equal(cancelled,2);assert.equal(h.cacheState().active,0);assert.equal((await call(h,req('healthy-after'))).code,200);
});
