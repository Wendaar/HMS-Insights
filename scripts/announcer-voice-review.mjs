import {mkdir,writeFile} from 'node:fs/promises';
import {createElevenLabs} from '../src/app/elevenlabs.js';
import {toolStore} from '../src/infrastructure/tool-instances.js';
import {janVoice,arenaModels} from '../public/show-control/announcer.js';
import {synthesisText} from '../src/app/announcer-cache.js';

// Explicitly invoked, Preview-only, persistent one-shot review. No retries.
// This fixed run ID must never be changed to bypass a consumed reservation.
export async function announcerVoiceReview(){
 if(process.env.VERCEL_ENV!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!=='codex/arena-show-v2-2')throw Error('Preview-only voice review');
 const store=toolStore({tool:'announcer-review-preview'}),org='PHM',slug='voice-comparison-20261228',provider=createElevenLabs();
 const text='Gól domácích! V čase čtrnáct šestnáct skóruje číslo deset, Milan Nový. Asistence Tomáš Dvořák. Sparta Praha vede dva jedna.';
 const cases=arenaModels.flatMap(([modelId])=>['neutral','hype'].map(style=>({modelId,style,text:synthesisText(text,style)})));
 let row=await store.get(org,slug);
 if(!row){const account=await provider.inspect(janVoice);if(account.subscriptionStatus!==200||account.modelsStatus!==200||account.voiceStatus!==200)throw Error('Account verification failed; no paid requests');
  for(const [id]of arenaModels){const m=account.models.find(m=>m.id===id);if(!m?.tts||!m.czech||m.rates?.character_cost_multiplier>1||account.voice?.sharingRate>1)throw Error('Unverified model cost; no paid requests');}
  const reserved=cases.reduce((n,c)=>n+c.text.length,0);if(reserved>1500||account.subscription.limit-account.subscription.used<2000)throw Error('Review budget unavailable');
  row=await store.save(org,slug,{limit:2000,reserved,baseline:account.subscription.used,attempted:[],samples:[],status:'running'},0,null);if(!row)throw Error('Review already reserved by another build');
 }else if(row.draft.status==='running')throw Error('Prior review interrupted; no automatic retry');
 if(row.draft.status==='running'){
  const state=row.draft;
  try{for(let i=0;i<cases.length;i++){
   const c=cases[i],before=await provider.inspect(janVoice);if(before.subscriptionStatus!==200||before.subscription.used-state.baseline+cases.slice(i).reduce((n,c)=>n+c.text.length,0)>2000)throw Error('Cannot safely verify remaining budget');
   state.attempted.push(i);row=await store.save(org,slug,state,row.revision,null);if(!row)throw Error('Review reservation conflict');
   let result;try{result=await provider.generate({...c,voiceId:janVoice});}catch(e){throw Error('Provider '+(e.code??'failure')+' HTTP '+(e.upstreamStatus??e.status??'unknown'));}
   const after=await provider.inspect(janVoice),delta=after.subscriptionStatus===200?after.subscription.used-state.baseline:null;
   const sample={...c,inputCharacters:c.text.length,chargedCredits:result.chargedCredits,firstByteMs:result.firstByteMs,elapsedMs:result.elapsedMs,bytes:result.audio.length,file:c.modelId+'-'+c.style+'.mp3'};
   const saved=await store.save(org,slug+'-clip-'+i,{base64:result.audio.toString('base64')},0,null);if(!saved)throw Error('Clip exists; refusing retry');
   state.samples.push(sample);state.usageAfter=after.subscription?.used??null;state.accountDelta=delta;
   row=await store.save(org,slug,state,row.revision,null);if(!row)throw Error('Review result conflict');
   if(result.chargedCredits===null||delta===null||delta>2000||state.samples.reduce((n,s)=>n+s.chargedCredits,0)>2000)throw Error('Cost verification failed; remaining tests stopped');
  }state.status='complete';}catch(e){state.status='stopped';state.error=e.message;}
  row=await store.save(org,slug,state,row.revision,null);if(!row)throw Error('Review completion conflict');
 }
 const verified=await provider.inspect(janVoice);if(verified.subscriptionStatus===200){row.draft.usageAfter=verified.subscription.used;row.draft.accountDelta=verified.subscription.used-row.draft.baseline;}
 await mkdir('public/announcer-review',{recursive:true});
 for(let i=0;i<row.draft.samples.length;i++){const clip=await store.get(org,slug+'-clip-'+i);await writeFile('public/announcer-review/'+row.draft.samples[i].file,Buffer.from(clip.draft.base64,'base64'));}
 await writeFile('public/announcer-review/report.json',JSON.stringify(row.draft,null,2));
 await writeFile('public/announcer-review/index.html', '<!doctype html><html lang="cs"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Arena AI · hlasové porovnání</title><body><h1>Jan · skutečné hlasové ukázky</h1><p>Preview test. Již hotové klipy: přehrání nic negeneruje. Stejný gól ve všech modelech. Časy níže měří server → hotový zvuk, nikoli celé kliknutí v aplikaci.</p>'+row.draft.samples.map(s=>'<section><h2>'+s.modelId+' · '+s.style+'</h2><p>'+s.elapsedMs+' ms · '+s.chargedCredits+' účtovaných kreditů</p><audio controls preload="none" src="'+s.file+'"></audio></section>').join('')+'<p>Celkem '+row.draft.reserved+' vstupních znaků, '+row.draft.samples.reduce((n,s)=>n+s.chargedCredits,0)+' potvrzených character-cost kreditů. Limit 2 000.</p></body></html>');
 console.log('ANNOUNCER_VOICE_REVIEW '+JSON.stringify(row.draft));
}
