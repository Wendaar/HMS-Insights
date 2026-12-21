import {createHash} from 'node:crypto';
import {mediaHosts} from '../../public/game-report-media.js';
import {flickrImage} from '../../public/venue-media.js';
import {retryAfterSeconds} from '../../public/image-retry-policy.js';
import {createImageDiagnostics} from './studio-image-diagnostics.js';

// Buffered Vercel responses must fit the 4.5 MB platform response limit.
// Keep margin; client-side/local uploads retain their independent 8 MiB limit.
const MAX_BYTES=4*1024*1024;
export function studioAssetUrl(value) {
  if(typeof value!=='string'||value.length>2048)throw new TypeError('Neplatný obrázek.');
  const u=new URL(value.replace('[size]','cropped_md'));
  // Fixed allowlist only; no redirects, ports, auth, queries or credentials.
  if(u.protocol!=='https:'||(!mediaHosts.includes(u.hostname)&&!flickrImage(value))||u.port||u.username||u.password||u.search||u.hash)throw new TypeError('Nepovolený zdroj obrázku.');
  return u;
}
function imageType(b) {
  if(b.length>=8&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'image/png';
  if(b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255)return 'image/jpeg';
  if(b.length>=12&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP')return 'image/webp';
  return null;
}
class ImageFailure extends Error {
  constructor(reason,status=502,retryAfter=15,upstreamStatus){super(reason);Object.assign(this,{reason,status,retryAfter,upstreamStatus});}
}
function upstreamFailure(response,now) {
  const status=response.status;
  if(status===404||status===410)return new ImageFailure('missing',404,60,status);
  if(status===403)return new ImageFailure('forbidden',403,15,status);
  if(status===429)return new ImageFailure('rate_limited',429,retryAfterSeconds(response.headers.get('retry-after'),now,30),status);
  return new ImageFailure(status>=300&&status<400?'redirect':'upstream',502,retryAfterSeconds(response.headers.get('retry-after'),now,15),status);
}
export function createStudioImageHandler(options={}) {
  const now=options.now??Date.now,diagnostics=createImageDiagnostics({...options,now});
  // Only short failure metadata persists. Successful bytes exist during flight
  // only: no unverified positive object cache or tenant/publication assumption.
  const pending=new Map(),failures=new Map();
  const maxFailures=Math.min(128,Math.max(1,options.maxFailures??128));
  let active=0;
  function remember(key,failure){
    for(const [k,v]of failures)if(v.until<=now())failures.delete(k);
    failures.delete(key);
    if(failures.size>=maxFailures)failures.delete(failures.keys().next().value);
    failures.set(key,{failure,until:now()+failure.retryAfter*1000});
  }
  async function load(url,refresh){
    const signal=AbortSignal.timeout(options.timeoutMs??8000);
    try{
      const r=await(options.fetchImpl??fetch)(url,{...(refresh?{cache:'no-store'}:{}),redirect:'manual',credentials:'omit',signal,headers:{accept:'image/png,image/jpeg,image/webp',...(refresh?{'cache-control':'no-cache'}:{})}});
      if(!r.ok||r.status>=300){await r.body?.cancel().catch(()=>{});throw upstreamFailure(r,now());}
      if(Number(r.headers.get('content-length'))>MAX_BYTES){await r.body?.cancel().catch(()=>{});throw new ImageFailure('too_large');}
      const reader=r.body?.getReader();if(!reader)throw new ImageFailure('empty_body');
      const chunks=[];let size=0;
      try{
        for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>MAX_BYTES)throw new ImageFailure('too_large');chunks.push(Buffer.from(value));}
      }catch(e){await reader.cancel().catch(()=>{});throw e;}finally{reader.releaseLock();}
      const bytes=Buffer.concat(chunks),type=imageType(bytes);if(!type)throw new ImageFailure('invalid_image');
      return {bytes,type};
    }catch(error){
      if(error instanceof ImageFailure)throw error;
      throw new ImageFailure(signal.aborted||error?.name==='TimeoutError'||error?.name==='AbortError'?'timeout':'network',signal.aborted||error?.name==='TimeoutError'||error?.name==='AbortError'?504:502);
    }
  }
  const handler=async(req,res)=>{
    const started=now();
    res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store');
    if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Pouze čtení.',code:'method_not_allowed'});}
    let url;
    // Validation is the only branch allowed to classify a TypeError as HTTP 400.
    try{url=studioAssetUrl(req.query?.url);}catch{
      diagnostics.record({outcome:'invalid',reason:'invalid_source',status:400});
      return res.status(400).json({error:'HMS obrázek není dostupný.',code:'invalid_source'});
    }
    // Host partitions independent app domains. It never grants access and is
    // never forwarded to S3; all accepted assets still use the same allowlist.
    const host=typeof req.headers?.host==='string'?req.headers.host.toLowerCase().slice(0,255):'';
    const key=host+'\0'+url.href,assetId=createHash('sha256').update(key).digest('hex').slice(0,16);
    diagnostics.record({outcome:'requested',assetId});
    try{
      const refresh=req.query?.refresh==='1',cached=failures.get(key);
      if(cached?.until<=now())failures.delete(key);
      if(cached?.until>now()&&(!refresh||cached.failure.reason==='rate_limited')){
        failures.delete(key);failures.set(key,cached);
        diagnostics.record({outcome:'cooldown',assetId});
        throw new ImageFailure(cached.failure.reason,cached.failure.status,Math.max(1,Math.ceil((cached.until-now())/1000)),cached.failure.upstreamStatus);
      }
      if(refresh)failures.delete(key);
      let entry=pending.get(key);
      if(entry&&(!refresh||entry.refresh))diagnostics.record({outcome:'coalesced',assetId});
      else{
        if(active>=16)throw new ImageFailure('busy',503,1);
        active++;entry={refresh};pending.set(key,entry);
        diagnostics.record({outcome:'upstream_fetch',assetId});
        entry.promise=(async()=>{
          try{
            const result=await load(url,refresh);
            if(pending.get(key)===entry)failures.delete(key);
            diagnostics.record({outcome:'upstream_success',assetId,bytes:result.bytes.length});
            return result;
          }catch(error){
            diagnostics.record({outcome:'upstream_failure',assetId,reason:error.reason,status:error.status,upstreamStatus:error.upstreamStatus,retryAfter:error.retryAfter});
            if(pending.get(key)===entry)remember(key,error);
            throw error;
          }finally{active--;if(pending.get(key)===entry)pending.delete(key);}
        })();
      }
      const result=await entry.promise;
      diagnostics.record({outcome:'success',assetId,responseBytes:result.bytes.length,durationMs:now()-started,status:200});
      // Preserve the pre-V1 success policy for unmigrated consumers. The pilot
      // has a distinct query/cache identity; errors never share success policy.
      res.setHeader('Content-Type',result.type);res.setHeader('Cache-Control',refresh?'no-store':req.query?.policy==='studio-v1'?'public, max-age=15, s-maxage=15':'public, max-age=3600, s-maxage=86400');
      return res.status(200).send(result.bytes);
    }catch(error){
      const failure=error instanceof ImageFailure?error:new ImageFailure('internal');
      diagnostics.record({outcome:'failure',assetId,reason:failure.reason,status:failure.status,upstreamStatus:failure.upstreamStatus,retryAfter:failure.retryAfter,durationMs:now()-started});
      res.setHeader('Retry-After',String(failure.retryAfter));
      return res.status(failure.status).json({error:'HMS obrázek není dostupný.',code:failure.reason,retryAfter:failure.retryAfter});
    }
  };
  handler.diagnostics=diagnostics.snapshot;
  handler.cacheState=()=>({active,pending:pending.size,cooldowns:failures.size});
  return handler;
}
