import test from 'node:test';
import assert from 'node:assert/strict';
import {playerRepository,playerNamespace} from '../src/infrastructure/player-intelligence-repository.js';
import {createPlayerIntelligence} from '../src/app/player-intelligence.js';
import {createPlayersHandler} from '../src/web/players-handler.js';
import {aggregatePlayerFacts,playerScope} from '../src/domain/player-intelligence.js';
import {persistAnalysisPostgres} from '../src/infrastructure/postgres-repository.js';
import {analyzeHmsResponses} from '../src/app/analyze.js';
import {gameEvents,lineup} from '../src/fixtures/zbraslav-kosti.js';
import {id,playerTestEnv,playerDatabase,insertPlayerGame} from '../scripts/player-test-support.mjs';
test('real PostgreSQL migration, durable aggregation, transfers, correction/deletion and tenant guard',async()=>{
 const {pg,repo}=await playerDatabase();try{
  await insertPlayerGame(pg);await insertPlayerGame(pg,{game:101,team:22,season:12});
  await repo.drain(id(1));const s=await repo.state(id(1),id(50));assert.equal(s.public,false);assert.equal(s.projection.buckets.length,2);
  assert.equal(s.projection.buckets.reduce((n,b)=>n+b.counts.goals,0),4);
  await pg.query('update player_game_stats set goals=4 where game_id=$1',[id(100)]);
  assert.notEqual((await repo.state(id(1),id(50))).generation,(await repo.state(id(1),id(50))).cached_generation);
  await repo.drain(id(1));assert.equal((await repo.state(id(1),id(50))).projection.buckets.reduce((n,b)=>n+b.counts.goals,0),6);
  await pg.query('select player_intelligence_refresh_game($1)',[id(100)]);const g=(await repo.state(id(1),id(50))).generation;await pg.query('select player_intelligence_refresh_game($1)',[id(100)]);assert.equal((await repo.state(id(1),id(50))).generation,g);
  await repo.removeGame(id(2),id(100));assert.equal((await pg.query('select * from games')).rows.length,2);
  await repo.removeGame(id(1),id(100));await repo.drain(id(1));assert.equal((await repo.state(id(1),id(50))).projection.buckets.length,1);
  await assert.rejects(insertPlayerGame(pg,{game:100,org:2}),/organization cannot change/i);
  assert.equal((await pg.query('select * from player_intelligence_facts')).rows.length,1);
 }finally{await pg.close();}
});
test('public policy is fail closed, environment isolated and revokes warm access; log cursors bind generation',async()=>{
 const {pg,sql,repo}=await playerDatabase();try{
  for(let game=100;game<103;game++)await insertPlayerGame(pg,{game});await repo.drain(id(1));
  const service=createPlayerIntelligence({env:playerTestEnv,playerRepository:repo});
  const q={playerId:id(50)};await assert.rejects(service.profile('phm',q),e=>e.status===404);
  await repo.updatePublication(id(1),id(50),{revision:0,public:true,portraitAllowed:false});
  assert.equal((await service.profile('phm',q)).overview.goals.value,6);
  assert.equal((await service.profile('phm',q)).identity.portraitUrl,null);
  const production=playerRepository({sql,env:{...playerTestEnv,VERCEL_ENV:'production'}});assert.equal((await production.state(id(1),id(50))).public,false);assert.notEqual(playerNamespace({}),playerNamespace({VERCEL_ENV:'production'}));
  const page=await service.games('phm',{...q,limit:1});assert.equal(page.items.length,1);assert.ok(page.nextCursor);
  const next=await service.games('phm',{...q,limit:1,cursor:page.nextCursor});assert.notEqual(page.items[0].gameId,next.items[0].gameId);
  await assert.rejects(service.games('phm',{...q,cursor:page.nextCursor+'x'}),TypeError);
  await assert.rejects(service.profile('euchl',q),e=>e.status===404);
  await pg.query('delete from games where game_id=$1',[id(102)]);await assert.rejects(service.profile('phm',q),e=>e.status===503);await repo.drain(id(1));
  await assert.rejects(service.games('phm',{...q,cursor:page.nextCursor}),e=>e.status===409);
  await repo.updatePublication(id(1),id(50),{revision:1,public:false,portraitAllowed:false});
  await assert.rejects(service.profile('phm',q),e=>e.status===404);assert.equal((await service.search('phm',{q:'Št'})).items.length,0);
 }finally{await pg.close();}
});
test('sparse history stays unknown and eventless goalie has lineup observations without invented rates',async()=>{
 const {pg,repo}=await playerDatabase();try{
  await insertPlayerGame(pg,{sparse:true});await insertPlayerGame(pg,{game:101,player:51,goalie:true});await repo.drain(id(1));
  const s=createPlayerIntelligence({env:playerTestEnv,playerRepository:repo});
  const p=await s.profile('phm',{playerId:id(50)},{preview:true});assert.equal(p.overview.goals.value,null);assert.equal(p.coverage.complete,false);
  const k=await s.profile('phm',{playerId:id(51),role:'goalie'},{preview:true});assert.equal(k.overview.appearances.value,1);assert.equal(k.overview.savePercentage.value,null);assert.equal(k.overview.verifiedAppearances.value,null);assert.equal(k.identity.name,'Matěj Brankář');
  await insertPlayerGame(pg,{game:102,player:50,goalie:true});await repo.drain(id(1));
  assert.equal((await s.profile('phm',{playerId:id(50),role:'skater'},{preview:true})).identity.position,'F');assert.equal((await s.profile('phm',{playerId:id(50),role:'goalie'},{preview:true})).identity.position,'G');
  assert.ok(!JSON.stringify(p).includes('registration'));assert.throws(()=>playerScope({range:'career',seasonId:id(10)}),TypeError);
  assert.throws(()=>aggregatePlayerFacts([{game_id:'x',role:'skater',fact:{}},{game_id:'x',role:'skater',fact:{}}]),/Duplicate/);
 }finally{await pg.close();}
});
test('authorized publication requires explicit approval; public and foreign mutation requests rejected',async()=>{
 const {pg,repo}=await playerDatabase();try{
  await insertPlayerGame(pg);await repo.drain(id(1));const handler=createPlayersHandler({env:playerTestEnv,playerRepository:repo});
  const run=async(req)=>{let code,body;await handler(req,{setHeader(){},status(c){code=c;return this;},json(b){body=b;}});return {code,body};};
  const request={method:'POST',query:{org:'phm',action:'publish'},headers:{authorization:'Bearer test-only'},body:{playerId:id(50),revision:0}};
  assert.equal((await run(request)).code,400);assert.equal((await run({...request,headers:{}})).code,401);
  assert.equal((await run({...request,headers:{...request.headers,origin:'https://evil.example',host:'localhost'}})).code,403);
  assert.equal((await run({...request,body:{...request.body,publicationApproved:true}})).code,200);
  assert.equal((await run({...request,body:{...request.body,publicationApproved:true}})).code,409);
 }finally{await pg.close();}
});
test('existing transactional importer replays/corrects snapshots and CAS cannot publish obsolete aggregates',async()=>{
 const {pg,sql,repo}=await playerDatabase();try{
  const analysis=analyzeHmsResponses(gameEvents,lineup),org=analysis.game.organizationId;
  // Match Neon deferred query semantics, executing all writes in the actual PG transaction.
  const lazy={query(text,values=[]){return {text,values,then(resolve,reject){return sql.query(text,values).then(resolve,reject);}};},transaction:queries=>pg.transaction(async tx=>{for(const q of queries)await tx.query(q.text,q.values);})};
  const opts={sql:lazy,ensureSchema:false,refreshSeasonInsights:false,refreshRankingInsight:false};
  await persistAnalysisPostgres(analysis,opts);await repo.drain(org,{limit:50});
  const player=analysis.game.playerStats.find(p=>p.goals>0),before=await repo.state(org,player.playerId),count=(await pg.query('select count(*) n from player_intelligence_facts')).rows[0].n;
  await Promise.all([persistAnalysisPostgres(analysis,opts),persistAnalysisPostgres(analysis,opts)]);await repo.drain(org,{limit:50});
  assert.equal((await pg.query('select count(*) n from player_intelligence_facts')).rows[0].n,count);assert.deepEqual((await repo.state(org,player.playerId)).projection.buckets,before.projection.buckets);
  let raced=false;const raceSql={query:async(t,v)=>{if(!raced&&t.startsWith('update player_intelligence_state set projection')){raced=true;await pg.query('update player_game_stats set goals=goals+1 where game_id=$1 and player_id=$2',[analysis.game.gameId,player.playerId]);}return sql.query(t,v);}};
  await pg.query('update player_game_stats set goals=goals+1 where game_id=$1 and player_id=$2',[analysis.game.gameId,player.playerId]);
  const worker=playerRepository({sql:raceSql,env:playerTestEnv});assert.equal((await worker.drain(org,{limit:50})).saved,0);
  const dirty=await repo.state(org,player.playerId);assert.notEqual(dirty.generation,dirty.cached_generation);await repo.drain(org,{limit:50});
  assert.equal((await repo.state(org,player.playerId)).projection.buckets[0].counts.goals,player.goals+2);
  await assert.rejects(pg.transaction(async tx=>{await tx.query('delete from games where game_id=$1',[analysis.game.gameId]);throw Error('interrupt');}),/interrupt/);
  assert.equal((await pg.query('select count(*) n from player_intelligence_facts')).rows[0].n,count);
 }finally{await pg.close();}
});
test('one bounded-history failure is retried durably without starving other player aggregates',async()=>{
 const {pg,sql,repo}=await playerDatabase();try{
  await insertPlayerGame(pg);await insertPlayerGame(pg,{game:101,player:51,goalie:true});
  const failingSql={query:(text,values)=>text.startsWith('select * from player_intelligence_facts')&&values[1]===id(50)?Promise.resolve(Array(20001).fill({})):sql.query(text,values)};
  const result=await playerRepository({sql:failingSql,env:playerTestEnv}).drain(id(1));assert.equal(result.saved,1);assert.equal(result.failures[0].reason,'history-bound');
  const failed=await repo.state(id(1),id(50));assert.equal(failed.attempts,1);assert.notEqual(failed.generation,failed.cached_generation);assert.equal((await repo.drain(id(1))).processed,0);
  // A corrected contribution immediately makes that player's job eligible again.
  await pg.query('update player_game_stats set goals=3 where player_id=$1',[id(50)]);assert.equal((await repo.drain(id(1))).saved,1);
 }finally{await pg.close();}
});
