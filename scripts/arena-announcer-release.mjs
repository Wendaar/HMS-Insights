import {neon} from '@neondatabase/serverless';
import {createElevenLabs} from '../src/app/elevenlabs.js';
import {announcerConfig,janVoice} from '../public/show-control/announcer.js';

// Explicit PHM production release only. Does not publish unrelated draft edits.
export async function activateArenaAnnouncer(env=process.env){
 if(env.VERCEL_ENV!=='production'||env.VERCEL_GIT_COMMIT_REF!=='main'||!(env.VERCEL_GIT_COMMIT_MESSAGE??'').includes('[arena-v2-2-release]'))throw Error('Explicit production release required');
 const account=await createElevenLabs({env}).inspect(janVoice),model=account.models.find(m=>m.id==='eleven_v4_turbo');
 if(account.modelsStatus!==200||account.voiceStatus!==200||account.subscriptionStatus!==200||!model?.tts||!model.czech)throw Error('Production ElevenLabs access is not ready; activation stopped');
 const sql=neon(env.DATABASE_URL),rows=await sql.query("select draft,published,revision from hms_tool_instances where tool='media-mapping' and organization='PHM' and slug='library'");
 const old=rows[0],empty={schemaVersion:1,org:'PHM',bindings:[]};
 const update=value=>({...value,announcer:announcerConfig({...value?.announcer,enabled:true,defaultProvider:'elevenlabs',voiceId:janVoice,modelId:'eleven_v4_turbo'})});
 const draft=update(old?.draft??empty),published=update(old?.published??empty);
 const result=old?await sql.query("update hms_tool_instances set draft=$1::jsonb,published=$2::jsonb,revision=revision+1,updated_at=now(),published_at=now() where tool='media-mapping' and organization='PHM' and slug='library' and revision=$3 returning revision",[JSON.stringify(draft),JSON.stringify(published),old.revision]):await sql.query("insert into hms_tool_instances(tool,organization,slug,draft,published,published_at) values('media-mapping','PHM','library',$1::jsonb,$2::jsonb,now()) on conflict do nothing returning revision",[JSON.stringify(draft),JSON.stringify(published)]);
 if(result.length!==1)throw Error('Configuration changed during activation; no overwrite performed');
 console.log('ARENA_V2_2_RELEASE '+JSON.stringify({org:'PHM',model:'eleven_v4_turbo',voice:janVoice,revision:result[0].revision,preservedPublishedBindings:published.bindings.length,preservedDraftBindings:draft.bindings.length,paidRequests:0}));
}
