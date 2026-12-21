import test from 'node:test';
import assert from 'node:assert/strict';
import {createStudioImageHandler} from '../src/web/studio-image-handler.js';
import {createImageDiagnostics} from '../src/web/studio-image-diagnostics.js';
import {retryAfterSeconds} from '../public/image-retry-policy.js';
const url='https://prod-hms-wootera.s3.eu-central-1.amazonaws.com/private-looking-name';
const request={method:'GET',query:{url}};
function response(){return {headers:{},setHeader(k,v){this.headers[k]=v;},status(c){this.code=c;return this;},json(body){this.body=body;},send(body){this.body=body;}};}
const quiet={logger:null};
test('Retry-After supports delta/date, caps abuse and rejects malformed values',()=>{
  const now=Date.parse('2026-12-21T12:00Z');
  for(const [raw,want]of [['0',1],['12',12],['999999',300],['Mon, 21 Dec 2026 12:00:25 GMT',25],['Mon, 21 Dec 2026 11:00:00 GMT',1],['-2',15],['Infinity',15],['NaN',15],['1.5',15],['',15],[null,15]])assert.equal(retryAfterSeconds(raw,now),want,raw);
});
test('source failures retain distinct classes and finite Retry-After, without credential forwarding',async()=>{
  for(const [status,expected,code,after]of [[403,403,'forbidden',15],[404,404,'missing',60],[410,404,'missing',60],[429,429,'rate_limited',25],[502,502,'upstream',25],[503,502,'upstream',25],[302,502,'redirect',25]]){
    const r=response();let calls=0;
    await createStudioImageHandler({...quiet,fetchImpl:async(_url,opts)=>{calls++;assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'manual');assert.equal(opts.headers.authorization,undefined);return new Response(null,{status,headers:{'retry-after':'25'}});}})(request,r);
    assert.equal(r.code,expected);assert.equal(r.body.code,code);assert.equal(r.headers['Retry-After'],String(after));assert.equal(r.headers['Cache-Control'],'no-store');assert.equal(calls,1);
  }
});
test('fetch TypeError is network 502 rather than input 400; timeout is 504 and input never fetches',async()=>{
  for(const [error,status,code]of [[new TypeError('secret URL'),502,'network'],[new DOMException('secret','TimeoutError'),504,'timeout']]){
    const r=response();await createStudioImageHandler({...quiet,fetchImpl:async()=>{throw error;}})(request,r);assert.equal(r.code,status);assert.equal(r.body.code,code);assert.ok(!JSON.stringify(r.body).includes('secret'));
  }
  const r=response();await createStudioImageHandler({...quiet,fetchImpl:()=>assert.fail('fetch')})({method:'GET',query:{url:'https://localhost/a'}},r);assert.equal(r.code,400);assert.equal(r.headers['Retry-After'],undefined);
});
test('diagnostics bound unique-key floods, count suppressed errors and cannot break serving',()=>{
  let now=0;const logs=[],events=[],d=createImageDiagnostics({now:()=>now,logger:{warn:(...x)=>logs.push(x),info:(...x)=>logs.push(x)},onEvent:e=>events.push(e)});
  for(let i=0;i<1000;i++)d.record({outcome:'failure',reason:'network',assetId:String(i),status:502});
  assert.equal(logs.length,8);assert.equal(d.snapshot().counts.failure,1000);assert.equal(events.length,1000);
  now=60001;d.record({outcome:'success',bytes:8});assert.equal(logs.length,9);assert.equal(logs[8][1].counts.failure,1000);assert.equal(d.snapshot().bytes,8);
  assert.doesNotThrow(()=>createImageDiagnostics({logger:{warn(){throw Error();}},onEvent(){throw Error();}}).record({outcome:'failure',reason:'network'}));
});
test('handler diagnostics expose only opaque asset IDs and safe bounded reason labels',async()=>{
  const events=[],logs=[],h=createStudioImageHandler({logger:{warn:(...e)=>logs.push(e)},onEvent:e=>events.push(e),fetchImpl:async()=>{throw new Error('credentials and source details');}});
  await h(request,response());assert.equal(h.diagnostics().counts.failure,1);const all=JSON.stringify({events,logs});assert.ok(!all.includes('private-looking'));assert.ok(!all.includes('credentials'));assert.match(events[0].assetId,/^[a-f0-9]{16}$/);
});
