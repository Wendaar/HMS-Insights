import {sportingImage} from './game-report-media.js';
import {flickrImage} from './venue-media.js';
import {publicImageUrl,localSponsorAsset} from './sponsors/model.js';
import {retryAfterSeconds} from './image-retry-policy.js';

const MAX_BYTES=8*1024*1024,MAX_PIXELS=40000000;
export class ImageLoadError extends Error {
  constructor(code,{status=0,retryAfter=15}={}){super('Image unavailable');Object.assign(this,{code,status,retryAfter});}
}
// Shares bounded Blobs, never caller-owned ImageBitmaps. Each consumer receives
// its own decoded bitmap and must close it. No interval or automatic retries.
export function createImageLoader({fetchImpl=(...args)=>fetch(...args),decode=blob=>createImageBitmap(blob),now=Date.now,origin=()=>globalThis.location?.origin??'local',maxEntries=64,maxBytes=24*1024*1024,onEvent}={}) {
  const cache=new Map(),pending=new Map(),counts={};let bytes=0,active=0,nonce=0;
  maxEntries=Math.min(64,Math.max(1,maxEntries));maxBytes=Math.min(24*1024*1024,Math.max(1,maxBytes));
  const event=outcome=>{counts[outcome]=(counts[outcome]??0)+1;try{onEvent?.({outcome});}catch{}};
  const keyFor=(url,scope)=>origin()+'\0'+scope.slice(0,128)+'\0'+url;
  function remove(key){const old=cache.get(key);if(old){bytes-=old.weight;cache.delete(key);}}
  function store(key,record){
    for(const [k,v]of cache)if(v.until<=now())remove(k);
    remove(key);const weight=(record.blob?.size??0)+key.length*2+256;
    if(weight>maxBytes)return;
    while(cache.size>=maxEntries||bytes+weight>maxBytes)remove(cache.keys().next().value);
    cache.set(key,{...record,weight});bytes+=weight;
  }
  async function transport(url,source,refresh){
    const fetchUrl=source?'/api/studio-image?'+new URLSearchParams({url:source,policy:'studio-v1',...(refresh?{refresh:'1',v:`${now()}-${++nonce}`}:{})}):url;
    event('fetch');
    try{
      const r=await fetchImpl(fetchUrl,{...(refresh?{cache:'no-store'}:{}),mode:'cors',credentials:source||localSponsorAsset(url)?'same-origin':'omit',signal:AbortSignal.timeout(10000)});
      if(!r.ok){
        await r.body?.cancel().catch(()=>{});
        const status=r.status,code=status===404||status===410?'missing':status===403?'forbidden':status===429?'rate_limited':'upstream';
        throw new ImageLoadError(code,{status,retryAfter:retryAfterSeconds(r.headers.get('retry-after'),now(),code==='missing'?60:code==='rate_limited'?30:15)});
      }
      const type=r.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
      if(Number(r.headers.get('content-length'))>MAX_BYTES||!['image/png','image/jpeg','image/webp'].includes(type)){
        await r.body?.cancel().catch(()=>{});throw new ImageLoadError('invalid_image');
      }
      const reader=r.body?.getReader();if(!reader)throw new ImageLoadError('invalid_image');
      const chunks=[];let size=0;
      try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES)throw new ImageLoadError('too_large');chunks.push(value);}}
      catch(error){await reader.cancel().catch(()=>{});throw error;}finally{reader.releaseLock();}
      const control=r.headers.get('cache-control')??'',ttlMatch=control.match(/(?:^|,)\s*max-age=(\d+)/i);
      const age=Number(r.headers.get('age')??0),remaining=(ttlMatch?Number(ttlMatch[1]):15)-(Number.isFinite(age)?Math.max(0,age):0);
      const ttl=/\b(no-store|no-cache|private)\b/i.test(control)?0:Math.min(15,Math.max(0,remaining))*1000;
      return {blob:new Blob(chunks,{type}),ttl};
    }catch(error){
      if(error instanceof ImageLoadError)throw error;
      throw new ImageLoadError(error?.name==='AbortError'||error?.name==='TimeoutError'?'timeout':'network');
    }
  }
  async function load(url,{scope='',refresh=false}={}){
    if(typeof url!=='string'||url.length>12*1024*1024||typeof scope!=='string'||(!url.startsWith('data:image/')&&!localSponsorAsset(url)&&!publicImageUrl(url)))throw new ImageLoadError('invalid_source',{retryAfter:0});
    const source=sportingImage(url)??flickrImage(url),normalized=source??url,key=keyFor(normalized,scope);
    event('requested');let record=cache.get(key),blob;
    if(record?.until<=now()){remove(key);record=null;}
    if(record&&(!refresh||record.error?.code==='rate_limited')){
      cache.delete(key);cache.set(key,record);
      if(record.error){event('cooldown');throw new ImageLoadError(record.error.code,{status:record.error.status,retryAfter:Math.max(1,Math.ceil((record.until-now())/1000))});}
      event('hit');blob=record.blob;
    }else{
      if(refresh)remove(key);
      let entry=pending.get(key);
      if(entry&&(!refresh||entry.refresh))event('coalesced');
      else{
        if(active>=16)throw new ImageLoadError('busy',{retryAfter:1});
        active++;entry={refresh};pending.set(key,entry);
        entry.promise=(async()=>{
          try{const result=await transport(url,source,refresh);if(pending.get(key)===entry&&result.ttl>0)store(key,{blob:result.blob,until:now()+result.ttl});return result.blob;}
          catch(error){if(pending.get(key)===entry&&error.retryAfter>0)store(key,{error,until:now()+error.retryAfter*1000});throw error;}
          finally{active--;if(pending.get(key)===entry)pending.delete(key);}
        })();
      }
      blob=await entry.promise;
    }
    try{
      const image=await decode(blob);
      if(!image||!Number.isFinite(image.width)||!Number.isFinite(image.height)||image.width<=0||image.height<=0||image.width*image.height>MAX_PIXELS){image?.close();throw new ImageLoadError('too_many_pixels');}
      event('decoded');return image;
    }catch(error){
      const failure=error instanceof ImageLoadError?error:new ImageLoadError('decode');
      // A late decode failure must not replace a newer refreshed Blob.
      if(cache.get(key)?.blob===blob)store(key,{error:failure,until:now()+failure.retryAfter*1000});
      event('decode_failure');throw failure;
    }
  }
  return {load,clear(){cache.clear();pending.clear();bytes=0;},snapshot:()=>({entries:cache.size,bytes,active,pending:pending.size,counts:{...counts}})};
}
