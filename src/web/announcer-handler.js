import {organizationEntry} from '../app/organizations.js';
import {hasBearerSecret} from '../security/bearer-secret.js';
import {hasOperationsSession} from '../security/operations-session.js';
import {toolStore} from '../infrastructure/tool-instances.js';
import {mediaTool} from './media-mapping-handler.js';
import {announcerConfig} from '../../public/show-control/announcer.js';
import {createElevenLabs,AnnouncerError} from '../app/elevenlabs.js';
import {createAnnouncerCache} from '../app/announcer-cache.js';

export function createAnnouncerHandler(options={}){
  const env=options.env??process.env,provider=options.provider??createElevenLabs({env}),mappingStore=options.mappingStore??toolStore({env,tool:mediaTool(env)}),cache=options.cache??createAnnouncerCache({env,provider,store:options.audioStore});
  return async(req,res)=>{
    res.setHeader('cache-control','private, no-store');res.setHeader('vary','Authorization, Cookie');res.setHeader('x-content-type-options','nosniff');res.setHeader('referrer-policy','no-referrer');
    const fail=(status,code,error)=>res.status(status).json({code,error,fallback:'system'}),action=req.query?.action??'access';
    if(!['access','usage','capabilities','generate','prepare','asset','cleanup'].includes(action))return fail(400,'action','Neznámá operace hlasatele.');
    const method=['generate','prepare','cleanup'].includes(action)?'POST':'GET';if(req.method!==method){res.setHeader('allow',method);return fail(405,'method','Nepovolená metoda.');}
    let org;try{org=organizationEntry(req.query?.org,env);}catch{return fail(404,'organization','Neznámá organizace.');}
    const operations=env[`HMS_${org.code}_OPERATIONS_SECRET`],adminSecret=env[`HMS_${org.code}_TOOLS_ADMIN_SECRET`]||env[`HMS_${org.code}_WEBHOOK_SECRET`]||(org.code==='PHM'?env.HMS_WEBHOOK_SECRET:null);
    const admin=hasBearerSecret(req,operations)||hasBearerSecret(req,adminSecret),authorized=admin||hasOperationsSession(req,org,operations);
    if(req.headers.origin){try{if(new URL(req.headers.origin).host!==req.headers.host)throw Error();}catch{return fail(403,'origin','Požadavek pochází z jiné stránky.');}}
    if(action==='access')return res.status(200).json({org:org.code,authorized,admin,configured:provider.ready(),storageReady:!!(env.DATABASE_URL||options.audioStore),sandbox:env.VERCEL_ENV!=='production'});
    if(!authorized)return fail(401,'access','Pro AI hlasatele odemkněte obsluhu kódem organizace. System Announcer je dostupný bez placeného API.');
    if(['capabilities','prepare','cleanup'].includes(action)&&!admin)return fail(403,'admin','Přípravu a správu AI hlášení musí odemknout správce.');
    const cancelled=new AbortController(),abort=()=>cancelled.abort(),closed=()=>{if(!res.writableEnded)abort();};req.once?.('aborted',abort);res.once?.('close',closed);
    try{
      const instance=await mappingStore.get(org.code,'library'),published=announcerConfig(instance?.published?.announcer),draft=announcerConfig(instance?.draft?.announcer);
      if(action==='usage')return res.status(200).json({org:org.code,...await cache.usage(org.code,published)});
      if(action==='capabilities')return res.status(200).json({org:org.code,...await provider.inspect(draft.voiceId)});
      if(action==='asset'){
        const clip=await cache.asset(org.code,req.query.id);res.setHeader('content-type','audio/mpeg');res.setHeader('content-length',String(clip.audio.length));return res.status(200).send(clip.audio);
      }
      if(!String(req.headers['content-type']??'').startsWith('application/json'))return fail(400,'json','Vyžadován JSON.');
      let body;try{if(Buffer.byteLength(JSON.stringify(req.body??''))>7000)throw Error();body=typeof req.body==='string'?JSON.parse(req.body):req.body;if(!body||typeof body!=='object'||Array.isArray(body))throw Error();}catch{return fail(400,'body','Neplatný požadavek hlasatele.');}
      const fields=action==='generate'?['text','style','voiceId','modelId']:action==='prepare'?['quickId']:[];if(Object.keys(body).some(k=>!fields.includes(k)))return fail(400,'fields','Posílejte pouze text hlášení a jeho styl.');
      if(action==='cleanup')return res.status(200).json(await cache.cleanup(org.code,[...(instance?.draft?.bindings??[]),...(instance?.published?.bindings??[])].map(b=>b.assetId)));
      const settings=action==='prepare'?draft:published;
      if(!settings.enabled)return fail(403,'disabled','AI hlasatel nebyl pro tuto organizaci výslovně aktivován správcem.');
      if(!env.DATABASE_URL&&!options.audioStore)return fail(503,'storage','Centrální cache není připojená. Placené generování se nespustilo.');
      if(action==='generate'&&(body.voiceId!==settings.voiceId||body.modelId!==settings.modelId))return fail(409,'configuration_changed','Správce změnil hlas nebo model. Obnovte konfiguraci; nic se automaticky neopakuje.');
      const result=await cache.generate(org.code,settings,{text:body.text,style:body.style,quickId:body.quickId,permanent:action==='prepare',signal:req.signal?AbortSignal.any([req.signal,cancelled.signal]):cancelled.signal});
      if(action==='prepare')return res.status(200).json({org:org.code,assetId:'tts:'+result.key,cached:result.cached,inputCharacters:result.inputCharacters,chargedCredits:result.cached?0:result.chargedCredits,assets:await cache.assets(org.code)});
      const usage=await cache.usage(org.code,settings);
      res.setHeader('content-type','audio/mpeg');res.setHeader('x-announcer-cache',result.cached?'hit':'miss');res.setHeader('x-announcer-characters',String(result.cached?0:result.inputCharacters));res.setHeader('x-announcer-credits',result.cached?'0':result.chargedCredits===null?'unknown':String(result.chargedCredits));res.setHeader('x-announcer-server-ms',String(result.elapsedMs??0));res.setHeader('x-announcer-first-byte-ms',String(result.firstByteMs??0));res.setHeader('x-announcer-usage',Buffer.from(JSON.stringify(usage)).toString('base64url'));return res.status(200).send(result.audio);
    }catch(error){if(error instanceof TypeError)return fail(400,'input',error.message);if(error instanceof AnnouncerError)return fail(error.status,error.code,error.message);return fail(503,'unavailable','AI hlášení se nepodařilo připravit. Můžete přepnout na System Announcer; nic se automaticky neopakuje.');}finally{req.off?.('aborted',abort);res.off?.('close',closed);}
  };
}
