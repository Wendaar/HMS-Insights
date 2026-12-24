import test from 'node:test';import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {playerDatabase,playerTestEnv,insertPlayerGame,id} from '../scripts/player-test-support.mjs';
import {preparePlayerPopulation} from '../src/app/player-population.js';
import {createPlayerIntelligence} from '../src/app/player-intelligence.js';
import {normalizeHmsGame} from '../src/hms/normalize.js';
import {gameEvents,lineup} from '../src/fixtures/zbraslav-kosti.js';
import {recordedPlayerFact} from '../src/domain/player-recorded-fact.js';
import {playerRepository} from '../src/infrastructure/player-intelligence-repository.js';
import {refreshImportedPlayers} from '../src/app/player-incremental.js';

const raw=(game,away=1)=>({status:'FINISHED',startDate:'2026-10-10',HomeTeam:{teamId:id(20)},AwayTeam:{teamId:id(21)},HomeTeamGoals:2,AwayTeamGoals:away,HomeTeamSaves:3,AwayTeamSaves:2,Lineups:[50,51].map(n=>({Player:{playerId:id(n),firstName:'Synthetic',lastName:String(n)},teamId:id(20),ListPosition:{isGoalie:true}})),GameStars:[{Player:{playerId:id(50)},teamId:id(20)}],GameEvents:[{entity:'GameEventPenalty',penalizedTeamId:id(20),PenalizedPlayer:{playerId:id(50)},duration:'00:01:45'}]});

test('system repair converges across seasons and identities, shares one source/game, recovers lineups and isolates tenants',async()=>{
 const {pg,sql,repo}=await playerDatabase();try{
  for(const [game,org,season]of [[100,1,10],[101,1,12],[200,2,10]])await insertPlayerGame(pg,{game,org,season,goalie:true});
  await repo.drain(id(1),{limit:2});await repo.drain(id(2),{limit:2});
  await sql.query("update player_intelligence_state set projection=jsonb_set(projection,'{modelVersion}','\"legacy\"') where organization_id=$1",[id(1)]);
  let fetches=0;const options={sql,env:playerTestEnv,fetchPublicGameMetadata:async game=>{fetches++;return raw(game);}},call=input=>preparePlayerPopulation('phm',input,options);
  let inventory=await call({operation:'repair-inventory'});assert.equal(inventory.eligible,1);assert.equal(inventory.pending,1);assert.equal(inventory.scope.length,2);
  assert.equal((await call({operation:'repair-source-page'})).processed,1);assert.equal((await call({operation:'repair-source-page'})).processed,1);assert.equal((await call({operation:'repair-source-page'})).done,true);assert.equal(fetches,2);
  assert.equal((await sql.query("select count(*)::int n from player_intelligence_facts where organization_id=$1 and player_id=$2",[id(1),id(51)]))[0].n,2);
  const service=createPlayerIntelligence(options),old=await service.profile('phm',{playerId:id(50),role:'goalie'},{preview:true});assert.equal(old.freshness.stale,true);assert.equal(old.overview.appearances.value,2);
  let processed=0;for(let i=0;i<5;i++){const r=await call({operation:'repair-players',batchSize:2});processed+=r.processed;assert.ok(r.metrics.bytes<20000000);assert.ok(r.metrics.queries<100);if(!r.processed)break;assert.equal(r.statistics.failures.length,0);assert.ok(r.achievements.results.every(r=>r.saved));}assert.equal(processed,2);
  for(const player of [50,51]){const p=await service.profile('phm',{playerId:id(player),role:'goalie'},{preview:true}),g=await service.games('phm',{playerId:id(player),role:'goalie'},{preview:true});assert.equal(p.freshness.stale,false);assert.equal(p.overview.appearances.value,2);assert.equal(p.overview.saves.value,6);assert.equal(p.overview.ga.value,2);assert.equal(p.overview.savePercentage.value,75);assert.equal(p.overview.shutouts.value,0);assert.equal(p.overview.pim.value,player===50?3.5:0);assert.equal(p.overview.stars.value,player===50?2:0);assert.equal(g.items.length,2);assert.ok(g.items.every(g=>g.saves===3&&g.ga===1));}
  inventory=await call({operation:'repair-inventory'});assert.equal(inventory.pending,0);assert.equal(inventory.eligible,2);assert.equal(inventory.sources.exceptions,0);assert.equal((await call({operation:'repair-source-page'})).processed,0);assert.equal((await call({operation:'repair-players',batchSize:2})).processed,0);assert.equal(fetches,2);
  assert.equal((await sql.query("select count(*)::int n from hms_tool_instances where tool='player-preparation' and organization=$1",[id(2)]))[0].n,0);assert.equal((await repo.state(id(2),id(50))).projection.buckets[0].counts.stars,undefined);
  await pg.query('update games set away_score=8 where game_id=$1',[id(100)]);
  const changed=await preparePlayerPopulation('phm',{operation:'repair-source-page'},{...options,fetchPublicGameMetadata:async game=>{fetches++;return raw(game,8);}});assert.equal(changed.processed,1);assert.equal(fetches,3);assert.equal(changed.result.added,1);
 }finally{await pg.close();}
});

test('ordinary ingestion keeps per-player source facts without extra HTTP calls or team-stat changes',()=>{
 const a=normalizeHmsGame(gameEvents,lineup),before=structuredClone(a.teamStats);
 const metadata={status:'FINISHED',startDate:a.playedOn,HomeTeam:{teamId:a.homeTeamId},AwayTeam:{teamId:a.awayTeamId},HomeTeamGoals:a.homeScore,AwayTeamGoals:a.awayScore,HomeTeamSaves:7,AwayTeamSaves:8,GameStars:[],GameEvents:[],Lineups:a.eventSnapshot.roster.map(p=>({Player:{playerId:p.id},teamId:p.teamId,ListPosition:{isGoalie:p.isGoalie}}))};
 const b=normalizeHmsGame(gameEvents,lineup,null,metadata);assert.deepEqual(b.teamStats,before);assert.ok(Object.keys(b.eventSnapshot.recordedPlayerFacts).length>2);assert.ok(Object.values(b.eventSnapshot.recordedPlayerFacts).every(f=>f.evidence.stars===0));
 const wrong=normalizeHmsGame(gameEvents,lineup,null,{...metadata,HomeTeamGoals:999});assert.equal(wrong.eventSnapshot.recordedTeamTotals,undefined);
});
test('a current empty-history state is complete without nonexistent module scopes and never loops',async()=>{
 const {pg,sql}=await playerDatabase();try{await insertPlayerGame(pg);const call=input=>preparePlayerPopulation('phm',input,{sql,env:playerTestEnv});await call({operation:'repair-players',batchSize:1});await sql.query('delete from player_intelligence_facts');
 const upgraded=await call({operation:'repair-players',batchSize:1});assert.equal(upgraded.processed,1);assert.equal(upgraded.statistics.saved,1);assert.equal((await call({operation:'repair-inventory'})).pending,0);assert.equal((await call({operation:'repair-players',batchSize:1})).processed,0);
 await insertPlayerGame(pg,{game:101,player:51});assert.equal((await call({operation:'repair-players',batchSize:1})).statistics.saved,1);assert.equal((await call({operation:'repair-inventory'})).pending,0);
 await sql.query('delete from player_intelligence_modules where player_id=$1',[id(51)]);assert.equal((await call({operation:'repair-inventory'})).pending,1);assert.equal((await call({operation:'repair-players',batchSize:1})).statistics.saved,1);assert.equal((await call({operation:'repair-inventory'})).pending,0);
 }finally{await pg.close();}
});

test('model/source race cannot publish half-updated modules; the previous prepared profile remains readable',async()=>{
 const {pg,sql,repo}=await playerDatabase();try{await insertPlayerGame(pg,{goalie:true});await repo.drain(id(1));
 await sql.query('insert into player_achievement_jobs(organization_id,player_id,source_generation) values($1,$2,1)',[id(1),id(50)]);const before=(await repo.state(id(1),id(50))).projection,modules=await sql.query('select projection from player_intelligence_modules where player_id=$1 order by scope_key',[id(50)]);let raced=false;
 const worker=playerRepository({env:playerTestEnv,sql:{query:async(t,v)=>{if(!raced&&t.startsWith('with guard as materialized(select st.player_id')){raced=true;await sql.query('update player_achievement_jobs set source_generation=source_generation+1 where player_id=$1',[id(50)]);}return sql.query(t,v);}}});assert.equal((await worker.drain(id(1))).saved,0);assert.deepEqual((await repo.state(id(1),id(50))).projection,before);assert.deepEqual(await sql.query('select projection from player_intelligence_modules where player_id=$1 order by scope_key',[id(50)]),modules);assert.equal((await repo.drain(id(1))).saved,1);
 }finally{await pg.close();}
});

test('source rollback restores only its postimage and rejects concurrent lineup changes atomically',async()=>{
 const {pg,sql}=await playerDatabase();try{await insertPlayerGame(pg,{goalie:true});const options={sql,env:playerTestEnv,fetchPublicGameMetadata:async()=>raw(id(100))},call=input=>preparePlayerPopulation('phm',input,options),r=await call({operation:'repair-source-page'}),backupSlug=r.result.backupSlug;
 await sql.query("update player_intelligence_facts set fact=fact||'{\"pim\":99}'::jsonb where player_id=$1",[id(51)]);await assert.rejects(call({operation:'repair-rollback',backupSlug}),/rollback rejected/);assert.equal((await sql.query("select count(*)::int n from hms_tool_instances where slug='recorded-source-'||$1::text",[id(100)]))[0].n,1);
 const backup=(await sql.query('select draft from hms_tool_instances where slug=$1',[backupSlug]))[0].draft;await sql.query('update player_intelligence_facts set fact=$2::jsonb where player_id=$1',[id(51),JSON.stringify(backup.after.additions[0].fact)]);assert.equal((await call({operation:'repair-rollback',backupSlug})).restored,1);assert.equal((await sql.query('select count(*)::int n from player_intelligence_facts where player_id=$1',[id(51)]))[0].n,0);assert.equal((await sql.query("select count(*)::int n from hms_tool_instances where slug='recorded-source-'||$1::text",[id(100)]))[0].n,0);
 }finally{await pg.close();}
});

test('missing proof or an empty legacy timeline never erases a positive recorded save count',()=>{
 const f=recordedPlayerFact({saves:27,ga:0,recordedContext:{teamGA:8,teamSaves:null,savesKnown:true,goalsKnown:false,saveEvents:0,namedSaves:0,ownSaves:0,ownGA:0}},'goalie');assert.equal(f.saves,27);assert.equal(f.ga,8);
});

test('a later-ID canary never advances the whole-population cursor or skips earlier games',async()=>{
 const {pg,sql,repo}=await playerDatabase();try{await insertPlayerGame(pg,{game:100,goalie:true});await insertPlayerGame(pg,{game:101,goalie:true});await repo.drain(id(1));const service=createPlayerIntelligence({sql,env:playerTestEnv}),first=await service.games('phm',{playerId:id(50),role:'goalie',limit:1},{preview:true});assert.ok(first.nextCursor);let fetches=0;const options={sql,env:playerTestEnv,fetchPublicGameMetadata:async game=>{fetches++;return raw(game);}},call=input=>preparePlayerPopulation('phm',input,options);
 const canary=await call({operation:'repair-source-page',gameIds:[id(101)]});assert.equal(canary.result.gameId,id(101));assert.equal(canary.canary,true);await assert.rejects(service.games('phm',{playerId:id(50),role:'goalie',limit:1,cursor:first.nextCursor},{preview:true}),e=>e.status===409);assert.equal((await call({operation:'repair-source-page'})).result.gameId,id(100));assert.equal((await call({operation:'repair-source-page'})).done,true);assert.equal(fetches,2);
 }finally{await pg.close();}
});

test('completed production write activation fails before any legacy migration hook or database access',()=>{
 const script=new URL('../scripts/build-media-client.js',import.meta.url);for(const phase of ['source','release']){const r=spawnSync(process.execPath,['--input-type=module','-e','await import('+JSON.stringify(script.href)+')'],{windowsHide:true,encoding:'utf8',env:{...process.env,VERCEL_ENV:'production',VERCEL_PROJECT_ID:'isolated-test',DATABASE_URL:'',HMS_RECORDED_PHASE:phase,HMS_EVIDENCE_PHASE:'migrate'}});assert.notEqual(r.status,0);assert.match(r.stderr,/Only read-only recorded-stat inventory is activated/);}
});

test('ordinary non-PHM imports prepare the affected identities and their own tenant achievements',async()=>{
 const calls=[],options={env:{...playerTestEnv,HMS_PLAYER_ACCESS_MODE:'owner'},playerRepository:{drain:async(org,o)=>{calls.push({kind:'statistics',org,...o});return {saved:2};}},achievementRepository:{drain:async(org,o)=>{calls.push({kind:'achievements',org,...o});return {saved:2,results:[]};}}};await refreshImportedPlayers({game:{organizationId:id(2),playerStats:[{playerId:id(50)}],goalieStats:[{playerId:id(51)}]}},options);assert.equal(calls.length,2);assert.ok(calls.every(c=>c.org===id(2)));assert.deepEqual(calls[0].playerIds,[id(50),id(51)]);assert.equal(calls[1].orgCode,'EUCHL');
 calls.length=0;await refreshImportedPlayers({game:{organizationId:id(2),players:[{playerId:id(51)}]}},{...options,env:{...playerTestEnv,HMS_PLAYER_ACCESS_MODE:'off'}});assert.equal(calls.length,1);assert.deepEqual(calls[0].playerIds,[id(51)]);
});

test('oversized source streaming cancels early and records an unavailable source without inventing statistics',async()=>{
 const {pg,sql}=await playerDatabase();try{await insertPlayerGame(pg,{goalie:true});let chunks=0,cancelled=false;const stream=new ReadableStream({pull(controller){chunks++;controller.enqueue(new Uint8Array(1000000));if(chunks===10)controller.close();},cancel(){cancelled=true;}}),r=await preparePlayerPopulation('phm',{operation:'repair-source-page'},{sql,env:playerTestEnv,fetchImpl:async()=>new Response(stream)});assert.equal(r.processed,1);assert.equal(r.result.exceptions[0].reason,'HMS-metadata-unavailable');assert.equal(cancelled,true);assert.ok(chunks<10);assert.ok(r.metrics.bytes<6000000);assert.equal(r.result.added,0);
 }finally{await pg.close();}
});
