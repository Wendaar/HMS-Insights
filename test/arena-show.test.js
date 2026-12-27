import test from 'node:test';
import assert from 'node:assert/strict';
import {ShowAudio} from '../public/show-control/audio.js';
import {goalPlan,normalizeGoal,announcementPlan,quickAnnouncements,effectSlots,goalTemplates} from '../public/show-control/arena.js';
import {mediaKinds,resolveMedia} from '../public/media-mapping/model.js';
import {reconcile} from '../public/show-control/model.js';
import {showControlFeed} from '../src/domain/show-control.js';

const tick=()=>new Promise(r=>setImmediate(r));
function harness(play){
  const spoken=[],tracks=[];
  class Audio{constructor(url){this.url=url;tracks.push(this);}async play(){this.paused=false;await play?.(this);}pause(){this.paused=true;}removeAttribute(){}load(){}}
  const audio=new ShowAudio({AudioClass:Audio,Utterance:class{constructor(text){this.text=text;}},synth:{getVoices:()=>[],cancel(){},resume(){},pause(){},speak(u){spoken.push(u);}}});
  return {audio,spoken,tracks};
}
const goal={side:'home',team:'Spiders',clock:'14:16',scorer:{number:78,name:'Martin Misík'},assists:[{name:'Jan Novák'},{name:'Petr Svoboda'}],score:{home:3,away:2}};

test('neutral/favored/opponent goal plans share facts and only favored side celebrates',()=>{
  const neutral=goalPlan(goal),home=goalPlan(goal,'home'),away=goalPlan(goal,'away');
  assert.deepEqual(neutral,away);
  assert.deepEqual(neutral.filter(s=>s.slot).map(s=>s.slot),['announcement-intro','goal-accent','assist-accent','assist-accent','score-accent']);
  assert.equal(home.at(-1).slot,'home-celebration');assert.ok(home.some(s=>s.pitch>1));
  assert.match(home.map(s=>s.text).join(' '),/sedmdesát osm.*Martin Misík/);assert.doesNotMatch(JSON.stringify(home),/ÓÓ|áá/);
  assert.equal(goalPlan({...goal,side:'away'},'away').at(-1).slot,'home-celebration');
  assert.deepEqual(announcementPlan({type:'penalty',text:'Trest.'},'home'),announcementPlan({type:'penalty',text:'Trest.'},'neutral'));
  assert.equal(quickAnnouncements.length,11);
});
test('incomplete goals omit unknown clock, score, names and accents for missing assists',()=>{
  for(const scorer of [{number:'10'},{name:'Milan Nový'}]){
    const plan=goalPlan({side:'away',scorer}),text=plan.map(s=>s.text).join(' ');
    assert.doesNotMatch(text,/undefined|null|Čas|Stav utkání|Asistence/);
    assert.equal(plan.filter(s=>s.slot==='assist-accent').length,0);
  }
  assert.equal(normalizeGoal({side:'home',score:{home:'',away:0}}).score,null);
  assert.throws(()=>normalizeGoal({side:'home',clock:'12:99'}),/mm:ss/);
  assert.throws(()=>normalizeGoal({side:'foreign'}),/tým/);
});
test('LIVE goal plan exposes only validated facts and no private source fields',()=>{
  const data=showControlFeed({gameId:'g',HomeTeam:{teamId:'h',name:'Home'},AwayTeam:{teamId:'a',name:'Away'}},{gameId:'g',GameEventGoals:[{eventId:'1',gameTime:'14:16',scoredByTeamId:'h',scoredByPlayerId:'p',ScoredByPlayer:{playerId:'p',name:'Test',email:'secret'}}]});
  const event=data.events[0];assert.equal(event.goal.scorer.name,'Test');assert.equal(event.goal.score,null);assert.doesNotMatch(JSON.stringify(event),/secret|email/);
  assert.deepEqual(announcementPlan(event,'home'),goalPlan(event.goal,'home'));
});
test('all sequence slots resolve through existing mapping precedence and organization ownership',()=>{
  for(const [slot] of effectSlots){
    assert.ok(mediaKinds.includes(slot));const bindings=[{scope:'default',targetId:null,cue:slot,side:'both',assetId:'sound'},{scope:'team',targetId:'home',cue:slot,side:'both',assetId:'team'},{scope:'game',targetId:'match',cue:slot,side:'home',assetId:'game'}];
    const assets=['sound','team','game'].map(id=>({id,owner:'ORG',path:'/media/audio/shared/'+id+'.wav'}));
    assert.equal(resolveMedia({org:'ORG',bindings},assets,{org:'ORG',cue:slot,side:'home',homeId:'home',gameId:'match'}).asset.id,'game');
    assert.equal(resolveMedia({org:'ORG',bindings},assets,{org:'OTHER',cue:slot,side:'home'}),null);
  }
});
test('rapid clicks and delayed play promises never restore a replaced track',async()=>{
  const releases=[];const {audio,tracks}=harness(()=>new Promise(r=>releases.push(r)));
  const p1=audio.play('one','bed',{id:'one'}),p2=audio.play('two','effect',{id:'two'}),p3=audio.play('three','bed',{id:'three'});
  assert.equal(audio.activeId,'three');assert.ok(tracks[0].paused&&tracks[1].paused);assert.equal(Object.keys(audio.tracks).length,1);
  releases.reverse().forEach(r=>r());await Promise.all([p1,p2,p3]);assert.ok(tracks[0].paused&&tracks[1].paused);assert.equal(tracks[2].paused,false);
  audio.stop();assert.ok(tracks.every(t=>t.paused));assert.equal(audio.activeId,null);
});
test('sequences wait for real effect and speech completion; failed/missing effects continue',async()=>{
  const {audio,tracks,spoken}=harness(),states=[];
  audio.sequence([{slot:'intro'},{text:'Gól!'},{slot:'missing'},{slot:'broken'},{text:'Střelec.'}],null,s=>states.push(s),{resolveSlot:async slot=>slot==='missing'?null:{url:slot}});
  await tick();assert.equal(spoken.length,0);assert.equal(tracks.length,1);
  tracks[0].onended();assert.equal(spoken[0].text,'Gól!');assert.equal(tracks.length,1);
  spoken[0].onend();await tick();assert.equal(tracks.length,2);assert.equal(spoken.length,1);
  tracks[1].onerror();assert.equal(spoken[1].text,'Střelec.');spoken[1].onend();assert.deepEqual(states,['Done']);
});
test('STOP during an effect or a pending lookup cancels every remaining segment',async()=>{
  for(const duringLookup of [true,false]){
    const {audio,spoken,tracks}=harness(),states=[];let resolve;
    audio.sequence([{slot:'intro'},{text:'Never.'}],null,s=>states.push(s),{resolveSlot:()=>duringLookup?new Promise(r=>resolve=r):{url:'intro'}});
    await tick();const lateEnd=tracks[0]?.onended;audio.stop();if(duringLookup)resolve({url:'late'});else lateEnd();
    await tick();assert.equal(spoken.length,0);assert.deepEqual(states,['New']);assert.deepEqual(audio.tracks,{});
  }
});
test('a new pad interrupts a sequence even while speech or an effect is running',async()=>{
  for(const step of [{text:'Hello.'},{slot:'intro'}]){
    const {audio,spoken,tracks}=harness(),states=[];
    audio.sequence([step,{text:'Never.'}],null,s=>states.push(s),{resolveSlot:async()=>({url:'intro'})});await tick();
    const callback=spoken[0]?.onend??tracks[0]?.onended;
    await audio.play('new','bed',{id:'pad'});callback();await tick();assert.deepEqual(states,['New']);assert.equal(audio.activeId,'pad');assert.equal(Object.keys(audio.tracks).length,1);assert.equal(spoken.length,step.text?1:0);audio.stop();
  }
});
test('music/effect/speech levels remain independent and voice volume stays within API bounds',async()=>{
  const {audio,spoken,tracks}=harness();audio.volume=.2;audio.effectVolume=.7;audio.voiceVolume=5;
  await audio.play('music','bed');assert.equal(tracks[0].volume,.2);await audio.play('effect','effect');assert.equal(tracks[1].volume,.7);
  audio.speak('Hello.',null);assert.equal(spoken[0].volume,1);audio.stop();
});

test('additive structured facts preserve existing Done/Skipped event history',()=>{
  const old={id:'goal:1',type:'goal',side:'home',clock:'14:16',text:'Gól.',status:'Done'};
  assert.equal(reconcile([old],[{...old,goal}],['goal'])[0].status,'Done');
  old.status='Skipped';assert.equal(reconcile([old],[{...old,goal}],['goal'])[0].status,'Skipped');
});
test('per-part template changes are bounded and apply only to the selected template',()=>{
  const templates=goalTemplates({hype:{scorer:{rate:.8,pitch:1.2,pauseMs:500},goal:{rate:99}}});
  const plan=goalPlan(goal,'home',{},templates),index=plan.findIndex(s=>s.text?.includes('Střelcem'));
  assert.equal(plan[index].rate,.8);assert.equal(plan[index].pitch,1.2);assert.equal(plan[index+1].pauseMs,500);
  assert.equal(goalPlan(goal,'neutral',{},templates).find(s=>s.text?.includes('Střelcem')).rate,1);
  assert.equal(templates.hype.goal.rate,1.08);
});
test('STOP wins over a delayed resume promise',async()=>{
  const releases=[];const {audio,tracks}=harness(()=>new Promise(r=>releases.push(r)));
  const first=audio.play('one','bed');releases.shift()();await first;audio.pause();
  const resumed=audio.resume();audio.stop();releases.shift()();await resumed;assert.equal(tracks[0].paused,true);assert.deepEqual(audio.tracks,{});
});

test('neutral sequence slots do not accidentally inherit the home team mapping',()=>{
  const cue='attention-chime',config={org:'ORG',bindings:[{scope:'team',targetId:'home',cue,side:'both',assetId:'home'},{scope:'default',targetId:null,cue,side:'both',assetId:'general'}]};
  const assets=['home','general'].map(id=>({id,owner:'ORG',path:'/media/audio/shared/'+id+'.wav'}));
  assert.equal(resolveMedia(config,assets,{org:'ORG',cue,side:'both',homeId:'home'}).asset.id,'general');
});
