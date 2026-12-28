import test from 'node:test';
import assert from 'node:assert/strict';
import {announcerConfig,janVoice,compileAnnouncerPlan,AnnouncerClient} from '../public/show-control/announcer.js';
import {voiceLevel,voiceLimiterCurve} from '../public/show-control/voice-chain.js';
import {goalPlan} from '../public/show-control/arena.js';
import {ShowAudio} from '../public/show-control/audio.js';
import {createElevenLabs,AnnouncerError} from '../src/app/elevenlabs.js';
import {createAnnouncerCache,synthesisKey,synthesisText,announcerTool} from '../src/app/announcer-cache.js';
import {createAnnouncerHandler} from '../src/web/announcer-handler.js';
import {mediaMapping} from '../src/app/media-mapping.js';
import {createMediaMappingHandler} from '../src/web/media-mapping-handler.js';
import {mediaAssetUrl,resolveMedia,preparedAssetPath} from '../public/media-mapping/model.js';
import {sessionCookie} from '../src/security/operations-session.js';
const tick=()=>new Promise(r=>setImmediate(r));
export function announcerMemory(){const rows=new Map();return {rows,async get(org,slug){return structuredClone(rows.get(org+':'+slug)??null);},async save(org,slug,draft,revision){const key=org+':'+slug,before=rows.get(key);if((before?.revision??0)!==revision)return null;const row={draft:structuredClone(draft),published:before?.published??null,revision:revision+1};rows.set(key,row);return structuredClone(row);},async publish(org,slug,revision){const row=rows.get(org+':'+slug);if(row?.revision!==revision)return null;row.published=structuredClone(row.draft);row.revision++;return structuredClone(row);}};}
const settings=announcerConfig({enabled:true,defaultProvider:'elevenlabs'}),env={HMS_PHM_OPERATIONS_SECRET:'fixture-ops',HMS_PHM_TOOLS_ADMIN_SECRET:'fixture-admin',HMS_EUCHL_OPERATIONS_SECRET:'fixture-other'};
function providerStub(generate){const calls=[];return {calls,ready:()=>true,inspect:async()=>({models:[{id:'eleven_v4',tts:true,czech:true}],voice:{id:janVoice},subscription:{used:0,limit:1000}}),async generate(value){calls.push(value);return generate?generate(value):{audio:Buffer.from('fixture-audio'),chargedCredits:value.text.length,firstByteMs:10,elapsedMs:20};}};}
async function harness(){const audioStore=announcerMemory(),mappingStore=announcerMemory(),provider=providerStub();await mappingStore.save('PHM','library',{schemaVersion:1,org:'PHM',bindings:[],announcer:settings},0);await mappingStore.publish('PHM','library',1);const cache=createAnnouncerCache({store:audioStore,provider}),handler=createAnnouncerHandler({env,audioStore,mappingStore,provider,cache});return {audioStore,mappingStore,provider,cache,async call(action,body,extra={}){const res={headers:{},setHeader(k,v){this.headers[k]=v;},status(s){this.statusCode=s;return this;},json(data){this.data=data;return this;},send(data){this.data=data;return this;}};await handler({method:body?'POST':'GET',query:{org:'PHM',action,...extra.query},headers:{host:'test.local',origin:'https://test.local','content-type':'application/json',authorization:'Bearer fixture-ops',...extra.headers},body,...(extra.signal?{signal:extra.signal}:{}),...(extra.method?{method:extra.method}:{})},res);return res;}};}
const request={text:'Gól týmu Spiders. Střelec Martin Misík.',style:'neutral',voiceId:janVoice,modelId:settings.modelId};

test('AI is off by default, model/voice/budget validation is explicit and preview storage is isolated',()=>{
  assert.equal(announcerConfig().enabled,false);assert.equal(announcerConfig().defaultProvider,'system');
  for(const value of [{voiceId:'https://evil.test'},{modelId:'other-provider'},{dailyCharacterLimit:-1},{dailyCharacterLimit:100001},{enabled:'true'},{costPer1000Credits:-1}])assert.throws(()=>announcerConfig(value),TypeError);
  assert.notEqual(announcerTool({VERCEL_ENV:'production'}),announcerTool({VERCEL_ENV:'preview'}));
});
test('HTTP provider sends only text/voice/model/language to the official endpoint and reports actual headers',async()=>{
  const calls=[],adapter=createElevenLabs({env:{ELEVENLABS_API_KEY:'provider-fixture-secret'},fetchImpl:async(url,init)=>{calls.push({url,init});return new Response(Buffer.from('speech'),{headers:{'character-cost':'42','content-type':'audio/mpeg'}});}});
  const result=await adapter.generate({text:'[excited] Gól!',voiceId:janVoice,modelId:'eleven_v4'});assert.equal(result.chargedCredits,42);assert.equal(result.audio.toString(),'speech');
  assert.equal(calls.length,1);assert.equal(calls[0].url,'https://api.elevenlabs.io/v1/text-to-dialogue?output_format=mp3_44100_128');assert.equal(calls[0].init.headers['xi-api-key'],'provider-fixture-secret');
  assert.deepEqual(JSON.parse(calls[0].init.body),{model_id:'eleven_v4',language_code:'cs',inputs:[{text:'[excited] Gól!',voice_id:janVoice}]});
});
test('provider failures have no retries, raw response bodies, API key or account contacts',async()=>{
  let calls=0;const adapter=createElevenLabs({env:{ELEVENLABS_API_KEY:'private-fixture-key'},fetchImpl:async()=>{calls++;return new Response('private-fixture-key email@example.test',{status:401});}});
  await assert.rejects(adapter.generate({text:'Test',voiceId:janVoice,modelId:'eleven_v4'}),e=>e.code==='provider_access'&&!/private-fixture|email/.test(e.message));assert.equal(calls,1);
  const inspected=await adapter.inspect();assert.equal(inspected.modelsUpstreamStatus,401);assert.equal(inspected.subscription,null);assert.doesNotMatch(JSON.stringify(inspected),/private-fixture|email/);assert.equal(calls,4);
});
test('anonymous, foreign-organization, cross-origin and invalid-method requests never call the paid API',async()=>{
  const h=await harness();
  assert.equal((await h.call('generate',request,{headers:{authorization:''}})).statusCode,401);
  assert.equal((await h.call('generate',request,{headers:{authorization:'Bearer fixture-other'}})).statusCode,401);
  assert.equal((await h.call('generate',request,{headers:{origin:'https://foreign.test'}})).statusCode,403);
  assert.equal((await h.call('generate',undefined)).statusCode,405);
  assert.equal((await h.call('generate',request,{query:{org:'UNKNOWN'}})).statusCode,404);
  assert.equal((await h.call('generate',request,{query:{org:'EUCHL'},headers:{authorization:'Bearer fixture-other'}})).statusCode,403);
  assert.equal((await h.call('generate',{...request,HMSGame:{contacts:['private']}})).statusCode,400);assert.equal(h.provider.calls.length,0);assert.equal(h.audioStore.rows.size,0);
});
test('the existing organization Operations cookie authorizes audio, but not admin preparation',async()=>{
  const h=await harness(),cookie=sessionCookie({code:'PHM'},'fixture-ops').split(';')[0];
  const r=await h.call('generate',request,{headers:{authorization:'',cookie}});assert.equal(r.statusCode,200);assert.equal(r.headers['content-type'],'audio/mpeg');assert.equal(r.headers['x-announcer-cache'],'miss');assert.equal(h.provider.calls.length,1);
  assert.equal((await h.call('prepare',{quickId:'offside'},{headers:{authorization:'',cookie}})).statusCode,403);
  assert.equal((await h.call('generate',request,{headers:{authorization:'',cookie:sessionCookie({code:'EUCHL'},'fixture-other').split(';')[0]}})).statusCode,401);
});
test('replays survive service instances, and cache identity includes organization, model, voice and delivery',async()=>{
  const store=announcerMemory(),provider=providerStub(),one=createAnnouncerCache({store,provider});await one.generate('PHM',settings,request);
  const two=createAnnouncerCache({store,provider}),replay=await two.generate('PHM',settings,request);assert.equal(replay.cached,true);assert.equal(provider.calls.length,1);
  await two.generate('PHM',settings,{...request,style:'hype'});await two.generate('EUCHL',settings,request);await two.generate('PHM',{...settings,modelId:'eleven_v4'},request);await two.generate('PHM',{...settings,voiceId:'12345678901234567890'},request);assert.equal(provider.calls.length,5);
  assert.notEqual(synthesisKey('PHM',settings,'Text','neutral'),synthesisKey('EUCHL',settings,'Text','neutral'));
  assert.match(synthesisText('Gól!','hype'),/^\[excited/);assert.doesNotMatch(synthesisText('[shouts] Ofsajd.','neutral'),/\[/);
});
test('persistent generation leases prevent duplicate paid requests across workers',async()=>{
  let release;const store=announcerMemory(),provider=providerStub(()=>new Promise(r=>release=r)),a=createAnnouncerCache({store,provider}),b=createAnnouncerCache({store,provider});
  const first=a.generate('PHM',settings,request);await tick();await assert.rejects(b.generate('PHM',settings,request),e=>e.code==='preparing');assert.equal(provider.calls.length,1);
  release({audio:Buffer.from('audio'),chargedCredits:10});await first;assert.equal((await b.generate('PHM',settings,request)).cached,true);assert.equal(provider.calls.length,1);
});
test('limits fail closed before generation; cached audio remains free when budget is exhausted',async()=>{
  const store=announcerMemory(),provider=providerStub(),cache=createAnnouncerCache({store,provider});
  await assert.rejects(cache.generate('PHM',{...settings,dailyCharacterLimit:2},request),e=>e.code==='daily_limit');assert.equal(provider.calls.length,0);
  await cache.generate('PHM',settings,request);assert.equal((await cache.generate('PHM',{...settings,dailyCharacterLimit:0},request)).cached,true);assert.equal(provider.calls.length,1);
  await assert.rejects(cache.generate('PHM',settings,{text:'x'.repeat(901)}),TypeError);assert.equal(provider.calls.length,1);
});
test('server endpoint rejects a changed voice/model instead of continuing with an inconsistent announcer',async()=>{
  const h=await harness();const r=await h.call('generate',{...request,modelId:'eleven_v3'});assert.equal(r.statusCode,409);assert.equal(r.data.code,'configuration_changed');assert.equal(h.provider.calls.length,0);
});
test('admin-prepared neutral quick clips join the existing media library and remain organization protected',async()=>{
  const h=await harness(),prepared=await h.call('prepare',{quickId:'offside'},{headers:{authorization:'Bearer fixture-admin'}});assert.equal(prepared.statusCode,200);assert.equal(prepared.data.assets.length,1);assert.equal(h.provider.calls[0].text,'Ofsajd.');
  const [asset]=prepared.data.assets;assert.equal(asset.owner,'PHM');assert.equal(mediaAssetUrl(asset),asset.path);assert.equal(preparedAssetPath(asset.path,'EUCHL'),null);
  const config=mediaMapping({schemaVersion:1,bindings:[{scope:'default',targetId:null,cue:'quick:offside',side:'both',assetId:asset.id,volume:1,loop:false}]},'PHM',[asset]);assert.equal(resolveMedia(config,[asset],{org:'PHM',cue:'quick:offside',side:'both'}).asset.id,asset.id);
  const replay=await h.call('prepare',{quickId:'offside'},{headers:{authorization:'Bearer fixture-admin'}});assert.equal(replay.data.cached,true);assert.equal(h.provider.calls.length,1);
  assert.equal((await h.call('asset',undefined,{query:{id:asset.checksum},headers:{authorization:''}})).statusCode,401);
  assert.equal((await h.call('asset',undefined,{query:{id:asset.checksum}})).statusCode,200);
  assert.equal((await h.call('asset',undefined,{query:{org:'EUCHL',id:asset.checksum},headers:{authorization:'Bearer fixture-other'}})).statusCode,404);
  await h.mappingStore.save('PHM','library',config,2);await h.mappingStore.publish('PHM','library',3);assert.equal((await h.call('cleanup',{})).data.removed,0);
});
test('expired dynamic clips regenerate, prepared clips do not; number of audio slots stays bounded',async()=>{
  let clock=Date.now();const store=announcerMemory(),provider=providerStub(),cache=createAnnouncerCache({store,provider,now:()=>clock});
  await cache.generate('PHM',settings,request);await cache.generate('PHM',settings,{permanent:true,quickId:'offside'});clock+=25*3600000;
  await cache.generate('PHM',settings,request);await cache.generate('PHM',settings,{permanent:true,quickId:'offside'});assert.equal(provider.calls.length,3);
  for(let i=0;i<20;i++){clock+=61000;await cache.generate('PHM',settings,{text:'Test '+i,style:'neutral'});}
  assert.ok(store.rows.size<=49);assert.ok((await cache.usage('PHM',settings)).cacheEntries<=13);
});
test('Media Mapping retains announcer defaults when an older editor omits the optional field',async()=>{
  const store=announcerMemory();await store.save('PHM','library',{schemaVersion:1,org:'PHM',bindings:[],announcer:settings},0);
  const handler=createMediaMappingHandler({env,store,readAssets:async()=>[],announcerCache:{assets:async()=>[]}}),res={setHeader(){},status(s){this.code=s;return this;},json(data){this.data=data;}};
  await handler({method:'POST',query:{org:'PHM',action:'save'},headers:{authorization:'Bearer fixture-admin','content-type':'application/json'},body:{revision:1,config:{schemaVersion:1,bindings:[]}}},res);assert.equal(res.code,200);assert.deepEqual(res.data.instance.draft.announcer,settings);
});
test('AI plan combines adjacent Czech speech, removes missing effects, and preserves mapped boundaries',async()=>{
  const plan=goalPlan({side:'home',team:'Spiders',clock:'14:16',scorer:{number:78,name:'Martin Misík'},assists:[{name:'Milan Nový'}],score:{home:4,away:0}},'home');
  const merged=await compileAnnouncerPlan(plan,{pronunciations:[['Spiders','Spajdrs']]});assert.equal(merged.filter(s=>s.text).length,1);assert.match(merged[0].text,/Spajdrs.*Martin Misík.*Milan Nový.*čtyři nula/);assert.equal(merged[0].delivery,'hype');
  const split=await compileAnnouncerPlan(plan,{resolveSlot:async slot=>['goal-accent','assist-accent'].includes(slot)?{url:slot}:null});assert.equal(split.filter(s=>s.text).length,3);assert.deepEqual(split.filter(s=>s.asset).map(s=>s.slot),['goal-accent','assist-accent']);
});
function audioHarness(){const tracks=[],spoken=[];class FakeAudio{constructor(){tracks.push(this);}async play(){this.paused=false;}pause(){this.paused=true;}load(){}removeAttribute(){}}const audio=new ShowAudio({AudioClass:FakeAudio,Utterance:class{constructor(text){this.text=text;}},synth:{cancel(){},resume(){},pause(){},speak(u){spoken.push(u);}}});return {audio,tracks,spoken};}
test('STOP and a new pad cancel pending AI preparation and ignore even an uncooperative late response',async()=>{
  const {audio,tracks,spoken}=audioHarness(),states=[];let release,signal;audio.announcer=(text,style,s)=>{signal=s;return new Promise(r=>release=r);};audio.sequence([{text:'Gól.'}],null,s=>states.push(s));await tick();assert.equal(audio.preparing,true);audio.stop();assert.equal(signal.aborted,true);release(new Blob(['late']));await tick();assert.equal(tracks.length,0);assert.deepEqual(states,['New']);assert.equal(spoken.length,0);
  audio.sequence([{text:'Gól.'}],null);await tick();await audio.play('new-pad','effect');release(new Blob(['late']));await tick();assert.equal(tracks.length,1);assert.equal(audio.speaking,false);
});
test('AI speech and jingles advance on real end, with pause/resume and safe partial failure',async()=>{
  const {audio,tracks,spoken}=audioHarness(),states=[],calls=[];audio.announcer=async text=>{calls.push(text);if(text==='Druhá.')throw Error('Provider failed');return new Blob(['voice']);};
  audio.sequence([{text:'První.'},{slot:'accent'},{text:'Druhá.'}],null,s=>states.push(s),{resolveSlot:async()=>({url:'accent'})});await tick();await tick();assert.equal(tracks.length,1);assert.equal(audio.firstSpeechMs!==null,true);
  audio.pause();assert.equal(tracks[0].paused,true);await audio.resume();assert.equal(tracks[0].paused,false);tracks[0].onended();await tick();assert.equal(tracks.length,2);tracks[1].onended();await tick();assert.deepEqual(states,['New']);assert.equal(audio.lastError.partial,true);assert.equal(spoken.length,0);assert.deepEqual(calls,['První.','Druhá.']);
});
test('client replays generated audio without another HTTP call and never sends organization codes to Blob hosts',async()=>{
  const calls=[],client=new AnnouncerClient({org:()=> 'PHM',settings:()=>settings,fetchImpl:async(url,init)=>{calls.push({url,init});return new Response(Buffer.from('fixture'));}});client.authorized=true;client.secret='fixture-admin';
  await client.speech('Gól.','neutral');await client.speech('Gól.','neutral');assert.equal(calls.length,1);assert.equal(client.deviceHits,1);assert.equal(JSON.parse(calls[0].init.body).voiceId,janVoice);
  await client.fetchAsset({url:'https://example.public.blob.vercel-storage.com/audio.mp3'});assert.equal(calls[1].init.headers.authorization,undefined);
  await assert.rejects(client.fetchAsset({url:'/api/show-announcer?org=EUCHL&action=asset&id='+'a'.repeat(64)}),/organizaci/);assert.equal(calls.length,2);
});
test('RMS normalization has a bounded boost and the soft limiter preserves digital headroom',()=>{
  const buffer={sampleRate:100,numberOfChannels:1,getChannelData:()=>new Float32Array(100).fill(.01)};assert.equal(voiceLevel(buffer).gain,2);buffer.getChannelData=()=>new Float32Array(100).fill(.8);assert.ok(voiceLevel(buffer).gain<=1);
  const curve=voiceLimiterCurve();assert.ok([...curve].every(v=>Math.abs(v)<.85&&Number.isFinite(v)));assert.ok(curve[0]<0&&curve.at(-1)>0);
});
