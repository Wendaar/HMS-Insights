import {arenaModels,janVoice} from '../../public/show-control/announcer.js';
export class AnnouncerError extends Error{constructor(code,message,status=503){super(message);Object.assign(this,{code,status});}}
export function createElevenLabs({env=process.env,fetchImpl=fetch,now=Date.now}={}){
  const request=async(path,init={})=>{
    if(!env.ELEVENLABS_API_KEY)throw new AnnouncerError('not_configured','ElevenLabs není připojeno. Použijte System Announcer.');
    let response;try{response=await fetchImpl('https://api.elevenlabs.io'+path,{...init,headers:{'xi-api-key':env.ELEVENLABS_API_KEY,...init.headers},signal:init.signal??AbortSignal.timeout(20000),redirect:'error'});}catch{throw new AnnouncerError('connection','Spojení s ElevenLabs se nepodařilo. Můžete přepnout na System Announcer.');}
    if(!response.ok){const error=new AnnouncerError(response.status===429?'provider_limit':response.status===401||response.status===403?'provider_access':'provider_error',response.status===429?'ElevenLabs omezilo požadavky nebo kredity. Použijte System Announcer.':'ElevenLabs požadavek odmítlo. Zkontrolujte oprávnění, kredity, hlas a model.',response.status===429?429:503);error.upstreamStatus=response.status;throw error;}
    return response;
  };
  return {
    ready:()=>!!env.ELEVENLABS_API_KEY,
    async inspect(voiceId=janVoice){
      if(!/^[a-zA-Z0-9]{16,40}$/.test(voiceId))throw new TypeError('Neplatné ID hlasu.');
      const read=async path=>{try{return {status:200,data:await(await request(path)).json()};}catch(e){return {status:e.status??503,error:e.code??'provider_error',upstreamStatus:e.upstreamStatus??null};}};
      const [models,subscription,voice]=await Promise.all([read('/v1/models'),read('/v1/user/subscription'),read('/v1/voices/'+voiceId)]);
      return {configured:!!env.ELEVENLABS_API_KEY,modelsStatus:models.status,modelsError:models.error??null,modelsUpstreamStatus:models.upstreamStatus??null,models:Array.isArray(models.data)?models.data.filter(m=>arenaModels.some(([id])=>id===m.model_id)).map(m=>({id:m.model_id,name:m.name,tts:m.can_do_text_to_speech===true,czech:m.languages?.some(l=>l.language_id==='cs')===true,rates:m.model_rates??null,tokenCost:m.token_cost_factor??null})):[],subscriptionStatus:subscription.status,subscriptionError:subscription.error??null,subscriptionUpstreamStatus:subscription.upstreamStatus??null,subscription:subscription.data?{used:subscription.data.character_count,limit:subscription.data.character_limit,overageLimit:subscription.data.max_credit_limit_extension??null}:null,voiceStatus:voice.status,voiceError:voice.error??null,voiceUpstreamStatus:voice.upstreamStatus??null,voice:voice.data?{id:voice.data.voice_id,name:voice.data.name,usageMultiplier:voice.data.usage_character_multiplier??null,sharingRate:voice.data.sharing?.rate??null}:null};
    },
    async generate({text,voiceId,modelId,signal}){
      const started=now();
      // One short HTTP dialogue keeps all requested text server-side. No LLM,
      // browser key, websocket service or automatic model retry is introduced.
      const response=await request('/v1/text-to-dialogue?output_format=mp3_44100_128',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({model_id:modelId,language_code:'cs',inputs:[{text,voice_id:voiceId}]}),signal:signal?AbortSignal.any([signal,AbortSignal.timeout(25000)]):AbortSignal.timeout(25000)});
      const rawCost=response.headers.get('character-cost'),cost=rawCost!==null&&Number.isFinite(Number(rawCost))&&Number(rawCost)>=0?Number(rawCost):null;
      let size=0,firstByteMs=null;const chunks=[];
      for await(const chunk of response.body){if(firstByteMs===null)firstByteMs=now()-started;size+=chunk.length;if(size>4*1024*1024)throw new AnnouncerError('audio_size','Hlasové hlášení je příliš dlouhé.');chunks.push(Buffer.from(chunk));}
      if(!size)throw new AnnouncerError('empty_audio','ElevenLabs nevrátilo zvuk.');
      return {audio:Buffer.concat(chunks),contentType:'audio/mpeg',chargedCredits:cost,firstByteMs,elapsedMs:now()-started};
    }
  };
}
