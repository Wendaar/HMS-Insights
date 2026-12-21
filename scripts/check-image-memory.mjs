// Isolated-process payload stress. No production, S3, HMS or Vercel requests.
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {writeFile,mkdir} from 'node:fs/promises';
import {dirname} from 'node:path';
import {deflateSync} from 'node:zlib';
import {createStudioImageHandler} from '../src/web/studio-image-handler.js';

const arg=process.argv[2];
if(arg!=='--worker'){
  const runs=[];
  for(const n of [4,8,16]){
    const {stdout}=await promisify(execFile)(process.execPath,['--expose-gc',import.meta.filename,'--worker',String(n)],{windowsHide:true,maxBuffer:2e6,timeout:60000});runs.push(JSON.parse(stdout));
  }
  const output=arg??'artifacts/image-reliability-v1/memory.json';
  const result={at:new Date().toISOString(),mode:'isolated local actual handler; streamed synthetic valid PNG, retained responses',productionRequests:0,limitations:['RSS includes allocator retention and fixture generation.','Not a live Vercel memory measurement.','No claim that 8192 MiB build memory is runtime function memory.'],runs};
  await mkdir(dirname(output),{recursive:true});await writeFile(output,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}else{
  await import('../api/game-summary.js'); // Include the existing shared function bundle imports.
  const concurrency=Number(process.argv[3]),width=1280,height=800;
  // A near-limit, poorly compressible 1.92 MP raster, not an image header stub.
  const raw=Buffer.alloc(height*(1+width*4));let state=123456789;
  for(let y=0;y<height;y++)for(let x=1;x<=width*4;x++){state^=state<<13;state^=state>>>17;state^=state<<5;raw[y*(1+width*4)+x]=state&255;}
  function crc(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
  function chunk(type,data){const b=Buffer.alloc(data.length+12);b.writeUInt32BE(data.length);b.write(type,4);data.copy(b,8);b.writeUInt32BE(crc(b.subarray(4,-4)),b.length-4);return b;}
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(width);ihdr.writeUInt32BE(height,4);ihdr[8]=8;ihdr[9]=6;
  const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raw,{level:1})),chunk('IEND',Buffer.alloc(0))]);
  assert.ok(png.length<=4*1024*1024);global.gc();let peak=process.memoryUsage().rss;const baseline={...process.memoryUsage()};
  function sample(){peak=Math.max(peak,process.memoryUsage().rss);}
  let releaseBad;const badGate=new Promise(r=>releaseBad=r);
  const handler=createStudioImageHandler({logger:null,fetchImpl:async url=>{
    if(url.pathname==='/unavailable'){await badGate;return new Response(null,{status:404});}
    let offset=0;
    return new Response(new ReadableStream({pull(controller){sample();if(offset>=png.length){controller.close();return;}const end=Math.min(png.length,offset+256*1024);controller.enqueue(Buffer.from(png.subarray(offset,end)));offset=end;}}),{headers:{'content-type':'image/png'}});
  }});
  async function load(name,retain=false){let body;const response={headers:{},setHeader(k,v){this.headers[k]=v;},status(c){this.code=c;return this;},json(b){body=b;},send(b){sample();assert.equal(b.length,png.length);if(retain)body=b;}};await handler({method:'GET',headers:{host:'isolated.test'},query:{url:'https://prod-hms-wootera.s3.eu-central-1.amazonaws.com/'+name}},response);return {status:response.code,body};}
  const rounds=[];
  for(let r=0;r<3;r++){
    let results=await Promise.all(Array.from({length:concurrency},(_,i)=>load('round-'+r+'-'+i,true)));sample();assert.ok(results.every(x=>x.status===200));assert.equal(handler.cacheState().active,0);
    results=null;global.gc();await new Promise(r=>setImmediate(r));global.gc();rounds.push({...process.memoryUsage()});
  }
  const bad=Promise.all(Array.from({length:20},()=>load('unavailable')));const healthy=await Promise.all(Array.from({length:4},(_,i)=>load('healthy-'+i)));assert.ok(healthy.every(x=>x.status===200));assert.equal(handler.cacheState().active,1);releaseBad();assert.ok((await bad).every(r=>r.status===404));assert.equal(handler.diagnostics().counts.upstream_failure,1);assert.equal((await load('healthy-after')).status,200);
  sample();global.gc();await new Promise(r=>setImmediate(r));global.gc();
  console.log(JSON.stringify({concurrency,sharedFunctionImportsLoaded:true,width,height,imageBytes:png.length,baseline,peakRssBytes:Math.max(peak,process.resourceUsage().maxRSS*1024),rounds,afterGc:process.memoryUsage(),cacheState:handler.cacheState(),unavailableDidNotBlockHealthy:true,requests:handler.diagnostics().counts}));
}
