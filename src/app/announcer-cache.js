import {createHash,randomUUID} from 'node:crypto';
import {toolStore} from '../infrastructure/tool-instances.js';
import {createElevenLabs,AnnouncerError} from './elevenlabs.js';
import {quickAnnouncements} from '../../public/show-control/arena.js';
export const announcerTool=env=>env.VERCEL_ENV==='production'?'announcer-audio':'announcer-audio-preview';
export const maxVoiceBytes=1024*1024,cacheSlots=48,cacheBytes=12*1024*1024;
const ttl=24*60*60*1000;
export function synthesisText(text,style){
  if(typeof text!=='string'||!text.trim()||text.length>900||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text)||!['neutral','hype'].includes(style))throw new TypeError('Hlášení musí obsahovat 1–900 znaků a platný styl.');
  // Only application-owned delivery tags reach the provider. No raw HMS object
  // or user-injected tag is forwarded.
  const spoken=text.replace(/\[[^\]]*\]/g,'').trim();if(!spoken)throw new TypeError('Chybí text hlášení.');
  return (style==='hype'?'[excited, energetic sports announcer] ':'')+spoken;
}
export const synthesisKey=(org,settings,text,style)=>createHash('sha256').update(JSON.stringify([1,org,settings.voiceId,settings.modelId,style,text])).digest('hex');
export function createAnnouncerCache({env=process.env,store=toolStore({env,tool:announcerTool(env)}),provider=createElevenLabs({env}),now=Date.now}={}){
  const initial=()=>({v:1,day:new Date(now()).toISOString().slice(0,10),characters:0,chargedCredits:0,unknownCharges:0,generations:0,hits:0,calls:[],entries:[],leases:[]});
  function prune(value){const s=value??initial(),day=new Date(now()).toISOString().slice(0,10);if(s.day!==day)Object.assign(s,{day,characters:0,chargedCredits:0,unknownCharges:0,generations:0,hits:0,calls:[]});s.calls=(s.calls??[]).filter(t=>t>now()-60000);s.leases=(s.leases??[]).filter(l=>l.until>now());s.entries=(s.entries??[]).filter(e=>e.permanent||e.at>now()-ttl);return s;}
  async function change(org,update){for(let i=0;i<5;i++){const row=await store.get(org,'index'),s=prune(structuredClone(row?.draft));const result=update(s);const saved=await store.save(org,'index',s,row?.revision??0,null);if(saved)return result;}throw new AnnouncerError('conflict','Hlasatel je právě vytížený. Zkuste povel znovu.',409);}
  async function readClip(org,key,permanentOnly=false){
    const state=prune((await store.get(org,'index'))?.draft),entry=state.entries.find(e=>e.key===key&&(!permanentOnly||e.permanent));if(!entry)return null;
    const clip=(await store.get(org,'clip-'+entry.slot))?.draft;if(clip?.key!==key||typeof clip.base64!=='string')return null;
    return {...clip,audio:Buffer.from(clip.base64,'base64'),base64:undefined,cached:true};
  }
  const rate=s=>{if(s.calls.length>=40)throw new AnnouncerError('rate_limit','Limit požadavků hlasatele byl dosažen. Počkejte minutu.',429);s.calls.push(now());};
  return {
    async usage(org,settings){const s=prune((await store.get(org,'index'))?.draft);return {day:s.day,reservedCharacters:s.characters,dailyCharacterLimit:settings.dailyCharacterLimit,chargedCredits:s.chargedCredits,unknownCharges:s.unknownCharges,generations:s.generations,cacheHits:s.hits,cacheEntries:s.entries.length,estimatedCost:settings.costPer1000Credits===null?null:s.chargedCredits/1000*settings.costPer1000Credits};},
    async assets(org){const s=prune((await store.get(org,'index'))?.draft);return s.entries.filter(e=>e.permanent).map(e=>({id:'tts:'+e.key,title:'Arena AI · '+(quickAnnouncements.find(q=>q[0]===e.quickId)?.[1]??'Hlášení'),owner:org,path:'/api/show-announcer?'+new URLSearchParams({org,action:'asset',id:e.key}),bytes:e.bytes,checksum:e.key,kind:'audio',source:'tts',voiceId:e.voiceId,modelId:e.modelId}));},
    async asset(org,key){if(!/^[a-f0-9]{64}$/.test(key??''))throw new TypeError('Neplatný klip.');const clip=await readClip(org,key,true);if(!clip)throw new AnnouncerError('missing_asset','Připravené hlášení není dostupné.',404);return clip;},
    async generate(org,settings,{text,style='neutral',quickId=null,permanent=false,signal}={}){
      if(permanent){const quick=quickAnnouncements.find(q=>q[0]===quickId);if(!quick)throw new TypeError('Neplatné rychlé hlášení.');text=quick[2];style='neutral';}
      const finalText=synthesisText(text,style),key=synthesisKey(org,settings,finalText,style),cached=await readClip(org,key);
      if(cached){await change(org,s=>{rate(s);s.hits++;if(permanent){const entry=s.entries.find(e=>e.key===key);if(entry)Object.assign(entry,{permanent:true,quickId});}});return {...cached,key,cached:true,inputCharacters:finalText.length};}
      if(!provider.ready())throw new AnnouncerError('not_configured','ElevenLabs není připojeno. Použijte System Announcer.');
      if(signal?.aborted)throw new AnnouncerError('cancelled','Příprava hlášení byla zrušena.',409);
      const leaseId=randomUUID();
      const slot=await change(org,s=>{
        rate(s);if(s.entries.some(e=>e.key===key))throw new AnnouncerError('preparing','Hlášení je připravené. Zopakujte přehrání; další generování se nespustilo.',409);if(s.leases.some(l=>l.key===key))throw new AnnouncerError('preparing','Stejné hlášení se již připravuje. Další generování nebylo spuštěno.',409);
        if(s.leases.length>=2)throw new AnnouncerError('busy','Probíhá příprava jiného hlášení. Zkuste povel znovu.',429);
        if(settings.dailyCharacterLimit<=0||s.characters+finalText.length>settings.dailyCharacterLimit)throw new AnnouncerError('daily_limit','Denní limit organizace byl dosažen. Použijte System Announcer.',429);
        while(s.entries.filter(e=>!e.permanent).length>=12||s.entries.reduce((n,e)=>n+e.bytes,0)>cacheBytes-maxVoiceBytes){const oldest=s.entries.filter(e=>!e.permanent).sort((a,b)=>a.at-b.at)[0];if(!oldest)throw new AnnouncerError('cache_full','Knihovna připravených hlášení je plná. Správce může odstranit nepoužité klipy.',409);s.entries=s.entries.filter(e=>e!==oldest);}
        const occupied=new Set([...s.entries,...s.leases].map(e=>e.slot)),slot=Array.from({length:cacheSlots},(_,i)=>i).find(i=>!occupied.has(i));if(slot===undefined)throw new AnnouncerError('cache_full','Cache hlasatele je plná.',409);
        s.characters+=finalText.length;s.generations++;s.leases.push({key,id:leaseId,slot,until:now()+90000});return slot;
      });
      try{
        const result=await provider.generate({text:finalText,voiceId:settings.voiceId,modelId:settings.modelId,signal});
        if(result.audio.length>maxVoiceBytes)throw new AnnouncerError('audio_size','Hlášení je příliš dlouhé. Zkraťte text.');
        const current=await store.get(org,'index');if(!current?.draft?.leases?.some(l=>l.id===leaseId&&l.until>now()))throw new AnnouncerError('expired','Příprava hlášení již byla ukončena.',409);
        const previous=await store.get(org,'clip-'+slot),clip={key,base64:result.audio.toString('base64'),contentType:'audio/mpeg',inputCharacters:finalText.length,chargedCredits:result.chargedCredits,firstByteMs:result.firstByteMs,elapsedMs:result.elapsedMs};
        const written=await store.save(org,'clip-'+slot,clip,previous?.revision??0,null);if(!written)throw new AnnouncerError('conflict','Klip se nepodařilo uložit. Automatické generování se neopakuje.',409);
        await change(org,s=>{if(!s.leases.some(l=>l.id===leaseId))throw new AnnouncerError('expired','Příprava vypršela. Automatické generování se neopakuje.',409);s.leases=s.leases.filter(l=>l.id!==leaseId);s.entries=s.entries.filter(e=>e.key!==key);s.entries.push({key,slot,at:now(),bytes:result.audio.length,permanent,quickId,voiceId:settings.voiceId,modelId:settings.modelId});if(result.chargedCredits===null)s.unknownCharges++;else s.chargedCredits+=result.chargedCredits;});
        return {...result,key,cached:false,inputCharacters:finalText.length};
      }catch(error){await change(org,s=>{s.leases=s.leases.filter(l=>l.id!==leaseId);s.unknownCharges++;}).catch(()=>{});throw error;}
    },
    async cleanup(org,referencedIds=[]){const keep=new Set(referencedIds);let removed=[];await change(org,s=>{removed=s.entries.filter(e=>!e.permanent||!keep.has('tts:'+e.key));s.entries=s.entries.filter(e=>!removed.includes(e));});for(const e of removed){const row=await store.get(org,'clip-'+e.slot);if(row?.draft?.key===e.key)await store.save(org,'clip-'+e.slot,{key:null},row.revision,null);}return {removed:removed.length};}
  };
}
