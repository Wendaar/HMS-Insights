import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {preparePlayerPopulation} from '../src/app/player-population.js';import {refreshImportedPlayers} from '../src/app/player-incremental.js';
import {playerDatabase,playerTestEnv,id,insertPlayerGame} from '../scripts/player-test-support.mjs';import {toolSchema} from '../src/infrastructure/tool-instances.js';import {createPlayersHandler} from '../src/web/players-handler.js';import {playerOwnerSessionCookie} from '../src/security/player-owner-session.js';import {createPregameRankingsHandler} from '../src/web/pregame-rankings-handler.js';
import {ownerDirectoryInstance} from '../public/players/directory.js';
import {playerModuleIds} from '../public/widgets/definitions.js';
test('owner directory supplies the complete renderer contract without locking search to skaters',()=>{
 const instance=ownerDirectoryInstance(playerModuleIds);assert.equal(instance.playerSelection.mode,'search');assert.ok(instance.display.mode);assert.ok(instance.scope);assert.deepEqual(instance.modules,playerModuleIds);assert.equal(instance.role,undefined);
});
test('bounded population preparation resumes its durable checkpoint, prepares skaters without publishing and converges',async()=>{
 const {pg,sql}=await playerDatabase();try{await pg.exec(toolSchema);await pg.exec(await readFile(new URL('../db/migrations/013_player_achievements.sql',import.meta.url),'utf8'));for(let i=0;i<6;i++)await insertPlayerGame(pg,{game:100+i,player:50+i});
 const options={env:playerTestEnv,sql},input={seasonId:id(10)};
 const first=await preparePlayerPopulation('phm',{...input,operation:'bootstrap'},options);assert.equal(first.processed,5);assert.equal(first.done,false);
 const second=await preparePlayerPopulation('phm',{...input,operation:'bootstrap'},options);assert.equal(second.processed,1);assert.equal(second.done,true);assert.equal((await preparePlayerPopulation('phm',{...input,operation:'bootstrap'},options)).processed,0);
 const a=await preparePlayerPopulation('phm',{...input,operation:'players',batchSize:2},options);assert.equal(a.processed,2);assert.equal(a.statistics.saved,2);assert.equal(a.achievements.saved,2);assert.ok(a.metrics.queries<100);assert.ok(a.metrics.bytes<20000000);
 const b=await preparePlayerPopulation('phm',{...input,operation:'players',batchSize:1},options);assert.equal(b.processed,1);const rest=await preparePlayerPopulation('phm',{...input,operation:'players'},options);assert.equal(rest.processed,3);assert.equal((await preparePlayerPopulation('phm',{...input,operation:'players'},options)).processed,0);
 const inventory=await preparePlayerPopulation('phm',{...input,operation:'inventory'},options);assert.equal(inventory.prepared,6);assert.equal(inventory.pending,0);assert.equal(inventory.seasons[0].skaters,6);assert.equal((await sql.query('select count(*)::int n from player_intelligence_publications where public=true'))[0].n,0);
 await assert.rejects(preparePlayerPopulation('euchl',{...input,operation:'players'},options),TypeError);
 }finally{await pg.close();}
});
test('preparation sizes cannot exceed the existing five-player bound and database failures remain sanitized',async()=>{
 for(const batchSize of [0,6,-1,1.5,'1'])await assert.rejects(preparePlayerPopulation('phm',{operation:'players',seasonId:id(10),batchSize},{env:playerTestEnv,sql:{query(){throw Error('must not query');}}}),TypeError);
 await assert.rejects(preparePlayerPopulation('phm',{operation:'players',seasonId:id(10),batchSize:1},{env:playerTestEnv,sql:{query(){throw Object.assign(Error('private SQL connection detail'),{code:'57014'});}}}),e=>e.code==='DATABASE_TIMEOUT'&&e.databaseCode==='57014'&&!JSON.stringify(e).includes('private SQL'));
});
test('population endpoint rejects anonymous, shared admin and read-only cookie access before database work',async()=>{
 const key='population-test-owner-secret-at-least-32-characters',env={...playerTestEnv,HMS_PLAYER_ACCESS_MODE:'owner',HMS_PLAYER_OWNER_SECRET:key,HMS_PLAYER_OWNER_ORGANIZATIONS:'PHM'},handler=createPlayersHandler({env,sql:{query:()=>{throw Error('must not query');}}});
 const cookie=playerOwnerSessionCookie({code:'PHM',id:id(1)},key).split(';')[0];for(const headers of [{},{authorization:'Bearer '+playerTestEnv.HMS_PHM_PORTAL_ADMIN_SECRET},{cookie}]){const r={setHeader(){},status(s){this.code=s;return this;},json(){}};await handler({method:'POST',query:{org:'phm',action:'population'},headers,body:{operation:'players',seasonId:id(10)}},r);assert.ok([401,403].includes(r.code));}
});
test('post-import preparation selects only affected identities and caps each achievement batch at five',async()=>{
 const calls=[],env={...playerTestEnv,HMS_PLAYER_ACCESS_MODE:'owner'},analysis={game:{organizationId:id(1),playerStats:[{playerId:id(50)},{playerId:id(51)}],goalieStats:[{playerId:id(52)}],players:[{playerId:id(50)}]}};
 await refreshImportedPlayers(analysis,{env,playerRepository:{drain:async(org,o)=>{calls.push(o);return {saved:3};}},achievementRepository:{drain:async(org,o)=>{calls.push(o);return {saved:3,results:[]};}}});assert.deepEqual(calls[0].playerIds,[id(50),id(51),id(52)]);assert.deepEqual(calls[1].playerIds,calls[0].playerIds);assert.equal(calls[1].limit,5);
});
test('daily player preparation failure cannot fail or alter the existing pregame-ranking response',async()=>{
 const handler=createPregameRankingsHandler({env:{HMS_PLAYER_ACCESS_MODE:'owner',CRON_SECRET:'cron-test-only-long-secret'},capture:async()=>({saved:1}),playerTick:async()=>{throw Error('retry later');}}),r={setHeader(){},status(s){this.code=s;return this;},json(d){this.data=d;}};await handler({method:'GET',headers:{authorization:'Bearer cron-test-only-long-secret'}},r);assert.equal(r.code,200);assert.deepEqual(r.data,{saved:1});
});
