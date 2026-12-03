import {createWidgetsHandler} from '../src/web/widgets-handler.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {achievementRepository} from '../src/infrastructure/player-achievements-repository.js';
import {readFile} from 'node:fs/promises';
import {createPlayersHandler} from '../src/web/players-handler.js';
import {playerTestEnv,id,playerDatabase,insertPlayerGame} from '../scripts/player-test-support.mjs';
const secret='owner-test-only-credential-at-least-32-characters';
const env={...playerTestEnv,VERCEL_ENV:'production',HMS_PLAYER_ACCESS_MODE:'owner',HMS_PLAYER_OWNER_SECRET:secret,HMS_PLAYER_OWNER_ORGANIZATIONS:'PHM'};
async function call(handler,q={},authorization,method='GET',body={}){const headers={},res={status(n){this.code=n;return this;},setHeader(k,v){headers[k]=v;},json(data){this.data=data;return this;}};await handler({query:{org:'phm',...q},headers:{...(authorization?{authorization:'Bearer '+authorization}:{})},method,body},res);return {...res,headers};}
test('production owner mode rejects all public surfaces before database work; shared codes and other organizations cannot enter',async()=>{
 let reads=0;const service=new Proxy({},{get:()=>async()=>{reads++;return {};}}),handler=createPlayersHandler({env,playerService:service});
 for(const action of ['profile','search','achievements','games','rankings','contexts','breakdown','modules','encounters','directory-contexts'])for(const q of [{},{preview:'1'},{portalPage:'players'},{widgetInstanceId:'published'},{_owner:'1'}])assert.equal((await call(handler,{action,...q})).code,401);
 assert.equal((await call(handler,{},playerTestEnv.HMS_PHM_PORTAL_ADMIN_SECRET)).code,401);assert.equal((await call(handler,{org:'euchl'},secret)).code,401);assert.equal(reads,0);const widgets=createWidgetsHandler({env,playerService:service,readLeaders:async()=>({items:[]})});assert.equal((await call(widgets,{action:'player-profile'})).code,401);assert.equal((await call(widgets,{action:'leaders'})).code,200);assert.equal(reads,0);
 const allowed=await call(handler,{action:'search',q:'player'},secret);assert.equal(allowed.code,200);assert.equal(reads,1);for(const action of ['bootstrap','drain','prepare-achievements'])assert.equal((await call(handler,{action},secret,'POST')).code,400);assert.equal(allowed.headers['cache-control'],'no-store');
 for(const action of ['publish','hide','remove-game','refresh-rankings'])assert.equal((await call(handler,{action},secret,'POST')).code,403);
});
test('production defaults disabled, invalid mode or missing owner credential fail closed; explicit development public behavior remains',async()=>{
 for(const settings of [{VERCEL_ENV:'production'},{...env,HMS_PLAYER_ACCESS_MODE:'typo'}])assert.equal((await call(createPlayersHandler({env:{...playerTestEnv,...settings},playerService:{}}))).code,404);
 assert.equal((await call(createPlayersHandler({env:{...env,HMS_PLAYER_OWNER_SECRET:''},playerService:{}}),{},secret)).code,401);
});
test('owner operator actions pass only explicit bounded IDs to existing preparation workflows',async()=>{
 const calls=[],repository={drain:async(org,options)=>{calls.push({org,options});return {};},bootstrap:async(org,options)=>{calls.push({org,options});return {};}};
 const handler=createPlayersHandler({env,playerService:{repository,prepareAchievements:async(org,options)=>{calls.push({org,options});return {};}}});
 for(const action of ['drain','prepare-achievements']){assert.equal((await call(handler,{action},secret,'POST',{playerIds:[id(50)]})).code,200);assert.deepEqual(calls.at(-1).options.playerIds,[id(50)]);}
 assert.equal((await call(handler,{action:'bootstrap'},secret,'POST',{gameIds:[id(100)]})).code,200);assert.deepEqual(calls.at(-1).options.gameIds,[id(100)]);
 const n=calls.length;assert.equal((await call(handler,{action:'drain'},secret,'POST',{playerIds:Array.from({length:6},(_,i)=>id(50+i))})).code,400);assert.equal(calls.length,n);
});
test('bounded cohort drain prepares only requested existing identities',async()=>{
 const {pg,repo}=await playerDatabase();try{await insertPlayerGame(pg,{player:50});await insertPlayerGame(pg,{game:101,player:51});const r=await repo.drain(id(1),{playerIds:[id(50)]});assert.equal(r.processed,1);assert.ok((await repo.state(id(1),id(50))).projection);assert.equal((await repo.state(id(1),id(51))).projection,null);await pg.exec(await readFile(new URL('../db/migrations/013_player_achievements.sql',import.meta.url),'utf8'));const a=achievementRepository({sql:{query:async(t,v)=>(await pg.query(t,v)).rows},env:playerTestEnv});await a.drain(id(1),{orgCode:'PHM',playerIds:[id(50)]});assert.equal((await pg.query('select count(*)::int n from player_achievement_jobs where player_id=$1',[id(51)])).rows[0].n,0);}finally{await pg.close();}
});
