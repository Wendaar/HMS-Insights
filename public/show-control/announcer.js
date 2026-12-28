import {spokenText} from './speech.js';
export const janVoice='7FpO7yFcBAfqM6vZJCg7';
export const arenaModels=[['eleven_v4_turbo','Eleven v4 Turbo'],['eleven_v4','Eleven v4'],['eleven_v3','Eleven v3']];
export function announcerConfig(value={}){
  if(!value||typeof value!=='object'||Array.isArray(value))throw new TypeError('Neplatné nastavení hlasatele.');
  const {enabled=false,defaultProvider='system',voiceId=janVoice,modelId='eleven_v4_turbo',dailyCharacterLimit=5000,costPer1000Credits=null}=value;
  if(typeof enabled!=='boolean'||!['system','elevenlabs'].includes(defaultProvider)||typeof voiceId!=='string'||!/^[a-zA-Z0-9]{16,40}$/.test(voiceId)||!arenaModels.some(([id])=>id===modelId)||!Number.isSafeInteger(dailyCharacterLimit)||dailyCharacterLimit<0||dailyCharacterLimit>100000||costPer1000Credits!==null&&(!Number.isFinite(costPer1000Credits)||costPer1000Credits<0||costPer1000Credits>10000))throw new TypeError('Zkontrolujte poskytovatele, hlas, model a limit hlasatele.');
  return {enabled,defaultProvider:enabled?defaultProvider:'system',voiceId,modelId,dailyCharacterLimit,costPer1000Credits};
}

export async function compileAnnouncerPlan(steps,{resolveSlot=async()=>null,pronunciations=[],language='cs',signal}={}){
  const result=[];let text='',delivery='neutral';
  const flush=()=>{if(!text.trim())return;const words=text.trim().split(/\s+/);let part='';for(const word of words){if(part.length+word.length>700&&part){result.push({text:part,delivery});part='';}for(let start=0;start<word.length;start+=700){const token=word.slice(start,start+700);if(part.length+token.length>700){result.push({text:part,delivery});part='';}part+=(part?' ':'')+token;}}if(part)result.push({text:part,delivery});text='';};
  const asset=async slot=>{try{return await resolveSlot(slot,signal);}catch(error){if(signal?.aborted)throw error;return null;}};
  for(const step of steps){
    if(signal?.aborted)throw new DOMException('Zrušeno','AbortError');
    if(step.slot){const resolved=await asset(step.slot);if(resolved&&!resolved.missing&&(resolved.url||resolved.blob||resolved.load)){flush();result.push({slot:step.slot,asset:resolved});}continue;}
    if(step.pauseMs!==undefined){flush();result.push(step);continue;}
    const prepared=step.quickSlot?await asset(step.quickSlot):null;
    if(prepared&&!prepared.missing){flush();result.push({text:spokenText(step.text,pronunciations,language),delivery:'neutral',prepared});continue;}
    const style=step.delivery==='hype'?'hype':'neutral';if(text&&delivery!==style)flush();delivery=style;text+=(text?' ':'')+spokenText(step.text??'',pronunciations,language);
  }
  flush();return result;
}

export class AnnouncerClient{
  constructor({org,settings,fetchImpl=globalThis.fetch.bind(globalThis),onStats=()=>{}}){Object.assign(this,{org,settings,fetchImpl,onStats});this.secret='';this.authorized=false;this.cache=new Map();this.deviceHits=0;}
  reset(){this.secret='';this.authorized=false;this.cache.clear();this.deviceHits=0;}
  async request(action,{body,signal,secret=this.secret}={}){
    const org=this.org(),r=await this.fetchImpl('/api/show-announcer?'+new URLSearchParams({org,action}),{method:body?'POST':'GET',headers:{...(secret?{authorization:'Bearer '+secret}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:signal?AbortSignal.any([signal,AbortSignal.timeout(35000)]):AbortSignal.timeout(35000),cache:'no-store'});
    if(org!==this.org())throw new DOMException('Organizace byla změněna','AbortError');
    if(!r.ok){const data=await r.json().catch(()=>({}));if(r.status===401)this.authorized=false;const error=new Error(data.error||'AI hlasatel není dostupný. Použijte System Announcer.');error.code=data.code??'connection';throw error;}return r;
  }
  async access(){const data=await(await this.request('access')).json();this.authorized=data.authorized===true;return data;}
  async unlock(code){
    const org=this.org();
    // Reuse the existing HttpOnly, SameSite Operations session when possible.
    const r=await this.fetchImpl('/api/operations?'+new URLSearchParams({org,action:'session'}),{method:'POST',headers:{authorization:'Bearer '+code,'content-type':'application/json'},body:'{}',signal:AbortSignal.timeout(15000)});
    if(org!==this.org())throw new DOMException('Organizace byla změněna','AbortError');
    const candidate=r.ok?'':code,data=await(await this.request('access',{secret:candidate})).json();if(!data.authorized)throw new Error('Zadejte platný kód obsluhy nebo správy organizace.');this.secret=candidate;this.authorized=true;return data;
  }
  async fetchAsset(asset,signal){
    if(asset.blob instanceof Blob)return asset.blob;
    const path=asset.url??asset.path;
    const protectedAsset=typeof path==='string'&&/^\/api\/show-announcer\?org=[A-Z][A-Z0-9_]{1,23}&action=asset&id=[a-f0-9]{64}$/.test(path);
    // Never send the organization's code to a Blob host or arbitrary asset URL.
    if(protectedAsset&&new URLSearchParams(path.split('?')[1]).get('org')!==this.org())throw new Error('Zvuk nepatří vybrané organizaci.');
    const r=await this.fetchImpl(path,{headers:protectedAsset&&this.secret?{authorization:'Bearer '+this.secret}:{},signal,cache:'no-store'});
    if(!r.ok){const error=new Error(r.status===401?'Připravené AI hlášení vyžaduje odemčení obsluhy organizace.':'Připravené hlášení není dostupné. Zkuste System Announcer.');if(r.status===401){error.code='access';this.authorized=false;}throw error;}return r.blob();
  }
  async speech(text,style,signal,prepared,settings){
    const org=this.org(),s=settings??this.settings();if(prepared?.voiceId&&(prepared.voiceId!==s.voiceId||prepared.modelId!==s.modelId))prepared=null;const key=JSON.stringify([org,s.voiceId,s.modelId,text,style,prepared?.url??null]);
    if(this.cache.has(key)){const blob=this.cache.get(key);this.cache.delete(key);this.cache.set(key,blob);this.deviceHits++;this.onStats({cache:'device',deviceHits:this.deviceHits});return blob;}
    if(!this.authorized)throw new Error('Odemkněte AI hlasatele kódem organizace, nebo zvolte System Announcer.');
    let blob;
    if(prepared)blob=await this.fetchAsset(prepared,signal);
    else{
      const r=await this.request('generate',{body:{text,style,voiceId:s.voiceId,modelId:s.modelId},signal});blob=await r.blob();
      let usage=null;try{usage=JSON.parse(atob(r.headers.get('x-announcer-usage').replaceAll('-','+').replaceAll('_','/')));}catch{}
      this.onStats({cache:r.headers.get('x-announcer-cache'),characters:Number(r.headers.get('x-announcer-characters')),credits:r.headers.get('x-announcer-credits'),serverMs:Number(r.headers.get('x-announcer-server-ms')),firstByteMs:Number(r.headers.get('x-announcer-first-byte-ms')),usage,deviceHits:this.deviceHits});
    }
    if(signal?.aborted||org!==this.org())throw new DOMException('Zrušeno','AbortError');
    if(blob.size>1024*1024)throw new Error('AI hlášení je příliš dlouhé.');this.cache.set(key,blob);
    while(this.cache.size>24||[...this.cache.values()].reduce((n,b)=>n+b.size,0)>12*1024*1024)this.cache.delete(this.cache.keys().next().value);
    return blob;
  }
}
