import test from 'node:test';
import assert from 'node:assert/strict';
import {buttonColors,colorPads,resolveButtonColor} from '../public/media-mapping/model.js';
import {mediaMapping} from '../src/app/media-mapping.js';
import {createMediaMappingHandler} from '../src/web/media-mapping-handler.js';

const config={org:'PHM',buttonColors:{'goal-home':'#aabbcc','goal-away':'#112233'}};
const resolve=(local={},extra={})=>resolveButtonColor(config,local,{org:'PHM',id:'goal-home',kind:'goal',...extra});
test('individual HOME/AWAY organization colors are strictly validated without changing old configs',()=>{
  assert.equal(colorPads.length,12);assert.deepEqual(buttonColors({'goal-home':'#AABBCC','goal-away':'#112233'}),config.buttonColors);
  for(const value of [null,[],{'goal':'#ffffff'},{'goal-home':'red'},{'goal-home':'#fff'},{'goal-home':'url(evil)'},{'foreign-home':'#123456'}])assert.throws(()=>buttonColors(value),TypeError);
  assert.deepEqual(mediaMapping({schemaVersion:1,bindings:[]},'PHM',[]),{schemaVersion:1,org:'PHM',bindings:[]});
  assert.deepEqual(mediaMapping({schemaVersion:1,bindings:[],buttonColors:config.buttonColors},'PHM',[]).buttonColors,config.buttonColors);
});
test('local exact color wins, legacy colors stay effective, and inheritance is an explicit per-pad decision',()=>{
  const legacy={goal:'#445566'};assert.equal(resolve(legacy).source,'legacy');assert.equal(resolve(legacy).color,'#445566');
  assert.equal(resolve({...legacy,'goal-home':'#778899'}).source,'local');
  const inherited={...legacy,'goal-home':null};assert.deepEqual(resolve(inherited),{color:'#aabbcc',source:'organization'});
  assert.equal(resolve(inherited,{id:'goal-away'}).color,'#445566');assert.deepEqual(legacy,{goal:'#445566'});
  assert.equal(resolve().color,'#aabbcc');assert.equal(resolve({},{id:'goal-away'}).color,'#112233');
  assert.equal(resolve({},{org:'EUCHL'}).source,'default');assert.equal(resolve({goal:'red'}).source,'organization');
});

function memory(){const rows=new Map();return {async get(org){return structuredClone(rows.get(org)??null);},async save(org,slug,draft,revision){const old=rows.get(org);if((old?.revision??0)!==revision)return null;const row={draft:structuredClone(draft),published:old?.published??null,revision:revision+1};rows.set(org,row);return structuredClone(row);},async publish(org,slug,revision){const row=rows.get(org);if(!row||row.revision!==revision)return null;row.published=structuredClone(row.draft);row.revision++;return structuredClone(row);}};}
const env={HMS_PHM_TOOLS_ADMIN_SECRET:'fixture-phm',HMS_EUCHL_TOOLS_ADMIN_SECRET:'fixture-euchl'};
const asset={id:'tone',owner:'*',path:'/media/audio/shared/test-tone.wav'};
const binding={scope:'default',targetId:null,cue:'goal',side:'both',assetId:'tone',volume:1,loop:false};
function harness(){const store=memory(),handler=createMediaMappingHandler({env,store,readAssets:async()=>[asset],loadSponsors:async()=>{throw Error('Colors must not add HMS reads');}});return {store,async call(action,body,{org='PHM',secret='fixture-phm'}={}){const res={setHeader(){},status(code){this.code=code;return this;},json(data){this.data=data;}};await handler({method:body?'POST':'GET',query:{org,action},body,headers:{host:'test.local',origin:'https://test.local','content-type':'application/json',authorization:'Bearer '+secret}},res);return res;}};}
test('colors use existing authorized draft/publication and revisions; other organizations cannot write',async()=>{
  const {call}=harness(),value={schemaVersion:1,bindings:[binding],buttonColors:config.buttonColors};
  assert.equal((await call('save',{revision:0,config:value},{secret:'fixture-euchl'})).code,401);
  const saved=await call('save',{revision:0,config:value});assert.equal(saved.code,200);assert.equal(saved.data.instance.revision,1);
  assert.equal((await call('public')).data.config.buttonColors,undefined);
  assert.equal((await call('publish',{revision:1})).code,200);
  const published=(await call('public')).data.config;assert.deepEqual(published.buttonColors,config.buttonColors);assert.deepEqual(published.bindings,[binding]);
  assert.equal((await call('public',undefined,{org:'EUCHL'})).data.config.buttonColors,undefined);
  assert.equal((await call('save',{revision:1,config:value})).code,409);
});
test('an older editor omitting colors preserves them; an explicit empty object resets defaults',async()=>{
  const {call}=harness();await call('save',{revision:0,config:{schemaVersion:1,bindings:[binding],buttonColors:config.buttonColors}});
  const older=await call('save',{revision:1,config:{schemaVersion:1,bindings:[binding]}});assert.equal(older.code,200);assert.deepEqual(older.data.instance.draft.buttonColors,config.buttonColors);
  const cleared=await call('save',{revision:2,config:{schemaVersion:1,bindings:[binding],buttonColors:{}}});assert.deepEqual(cleared.data.instance.draft.buttonColors,{});assert.deepEqual(cleared.data.instance.draft.bindings,[binding]);
});
