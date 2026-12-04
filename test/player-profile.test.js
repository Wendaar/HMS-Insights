import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {normalizeWidget,newWidget} from '../public/widgets/definitions.js';
import {createPlayersHandler} from '../src/web/players-handler.js';
import {createPlayerIntelligence} from '../src/app/player-intelligence.js';
import {aggregatePlayerFacts,profileProjection} from '../src/domain/player-intelligence.js';
import {id,playerTestEnv,playerDatabase,insertPlayerGame} from '../scripts/player-test-support.mjs';
test('profile instances persist selection/preset/order with strict profile module validation',()=>{
 const w=normalizeWidget({...newWidget('player-profile'),playerSelection:{mode:'fixed',playerId:id(50)},modules:['games','overview'],display:{mode:'compact'}});
 assert.deepEqual(normalizeWidget(JSON.parse(JSON.stringify(w))),w);assert.equal(w.range,'career');
 assert.throws(()=>normalizeWidget({...w,modules:['rating']}),TypeError);assert.throws(()=>normalizeWidget({...w,playerSelection:{mode:'fixed'}}),TypeError);
 assert.throws(()=>normalizeWidget({...w,modules:['games','games']}),TypeError);assert.throws(()=>normalizeWidget({...w,scope:{organisationId:'phm'}}),TypeError);
});
test('published widget locks apply on direct/module/log/context reads, warm hits and protected draft preview',async()=>{
 const {pg,repo}=await playerDatabase();try{
  await insertPlayerGame(pg);await insertPlayerGame(pg,{game:101,season:12,team:22});await repo.drain(id(1));await repo.updatePublication(id(1),id(50),{revision:0,public:true,portraitAllowed:false});
  const widget={widgetType:'player-profile',widgetInstanceId:'locked',playerSelection:{mode:'fixed',playerId:id(50)},scope:{seasonId:id(10),teamId:id(20)},modules:['overview','games']};
  const settings={seasonIds:[id(10),id(12)],widgets:[widget]},options={env:playerTestEnv,playerRepository:repo,store:{get:async()=>({published:settings,draft:settings})}},handler=createPlayersHandler(options);
  const run=async(query,extra={})=>{let code,body;await handler({method:'GET',headers:{},query:{org:'phm',widgetInstanceId:'locked',...query},...extra},{setHeader(){},status(c){code=c;return this;},json(b){body=b;}});return {code,body};};
  for(let n=0;n<2;n++){const good=await run({action:'profile'});assert.equal(good.code,200);assert.equal(good.body.overview.goals.value,2);assert.equal(good.body.contexts.length,1);assert.deepEqual(good.body.modules.map(m=>m.id),['overview','games']);}
  for(const action of ['profile','games','contexts','breakdown','rankings'])assert.equal((await run({action,seasonId:id(12)})).code,400);
  assert.equal((await run({action:'profile',playerId:id(51)})).code,400);assert.equal((await run({action:'profile',preview:'1'})).code,401);
  assert.equal((await run({action:'profile',preview:'1'},{headers:{authorization:'Bearer test-only'}})).code,200);
  const ctx=await run({action:'contexts'});assert.equal(ctx.body.items.length,1);assert.equal(ctx.body.items[0].seasonId,id(10));
  await repo.updatePublication(id(1),id(50),{revision:1,public:false,portraitAllowed:false});assert.equal((await run({action:'games'})).code,404);
 }finally{await pg.close();}
});
test('official shared rankings preserve transfers, ties, Stars order and goalie rates without live reads on GET',async()=>{
 const {pg,repo}=await playerDatabase();try{
  await insertPlayerGame(pg);await insertPlayerGame(pg,{game:101,goalie:true,player:51});await repo.drain(id(1));
  let upstream=0;const rows=[{PlayerId:id(50),TeamId:id(20),FirstName:'Test',LastName:'One',GP:2,G:2,A:1,P:3,Stars:2},{PlayerId:id(50),TeamId:id(22),FirstName:'Test',LastName:'One',GP:1,G:1,A:1,P:2,Stars:3},{PlayerId:id(55),TeamId:id(20),FirstName:'Test',LastName:'Peer',GP:3,G:3,A:2,P:5,Stars:2}];
  const service=createPlayerIntelligence({env:playerTestEnv,playerRepository:repo,widgetContext:async()=>({organization:{id:id(1)},scope:{seasonId:id(10)},directory:{teams:[{id:id(20)},{id:id(22)}]}}),fetchImpl:async url=>{upstream++;return {ok:true,json:async()=>url.pathname.endsWith('goaliesStats')?[{PlayerId:id(51),TeamId:id(20),FirstName:'Test',LastName:'Goalie',GP:1,GAA:0,SvP:100,Svs:9,GA:0},{PlayerId:id(56),TeamId:id(20),FirstName:'Test',LastName:'Zero shots',GP:1,GAA:0,SvP:100,Svs:0,GA:0}]:rows};}});
  await service.refreshRankings('phm',{seasonId:id(10)});const n=upstream;
  const q={playerId:id(50),seasonId:id(10)};
  const ranks=await service.rankings('phm',q,{preview:true});assert.equal(ranks.items.find(p=>p.metric==='points').value,5);assert.equal(ranks.items.find(p=>p.metric==='points').rank,1);
  const team=await service.rankings('phm',{...q,teamId:id(20)},{preview:true});assert.equal(team.items.find(p=>p.metric==='points').value,3);assert.equal(team.items.find(p=>p.metric==='points').rank,2);assert.equal(team.items.find(p=>p.metric==='stars').rank,1);
  assert.equal(upstream,n);await service.refreshRankings('phm',{seasonId:id(10),role:'goalie'});
  const keep=await service.rankings('phm',{playerId:id(51),seasonId:id(10),role:'goalie'},{preview:true});assert.equal(keep.items.find(p=>p.metric==='gaa').value,0);assert.equal(keep.items.find(p=>p.metric==='savePercentage').value,100);assert.equal((await pg.query("select count(*) n from player_intelligence_ranking_items where player_id=$1 and projection->>'metric'='savePercentage'",[id(56)])).rows[0].n,0);
  assert.equal((await service.profile('phm',{playerId:id(51)},{preview:true})).scope.role,'goalie');
  assert.equal((await service.profile('phm',{playerId:id(51)},{preview:true})).overview.savePercentage.value,null);
  // Expired public cache is unavailable until an operator refreshes it.
  // Ten visitor reads must never refresh or write rankings.
  await pg.exec("update player_intelligence_rankings set refreshed_at=now()-interval '10 minutes'");
  const refreshed=await Promise.all(Array.from({length:10},()=>service.rankings('phm',q,{preview:true})));assert.ok(refreshed.every(r=>r.state==='unavailable'));assert.equal(upstream,n+1);
  assert.ok(!JSON.stringify(refreshed[0]).includes('verifiedTeamIds'));
  const generation=await repo.orgGeneration(id(1));await pg.query('update player_game_stats set goals=goals+1 where game_id=$1',[id(100)]);
  assert.equal(await repo.saveRankings(id(1),'stale-test','skater',{items:[]},generation),false);
 }finally{await pg.close();}
});
test('large context payloads are bounded and contracts exclude private source fields',()=>{
 const rows=Array.from({length:1000},(_,i)=>({game_id:id(1000+i),role:'skater',team_id:id(20),competition_id:id(11),season_id:id(10+i),group_id:id(30),phase_id:id(40),played_on:'2026-10-10',fact:{name:'Žluťoučký Kůň',team:'Test Wolves',season:'2026/27',goals:1,assists:2,pim:0,contact:'private',birthDate:'2011-01-01',token:'secret'}}));
 const cube=aggregatePlayerFacts(rows),dto=profileProjection(cube,{range:'career',role:'skater'},{playerId:id(50),organisationId:id(1),generation:1,policyRevision:1});
 assert.equal(dto.contexts.length,25);assert.equal(dto.breakdown.length,10);assert.ok(dto.contextsNextOffset);assert.ok(Buffer.byteLength(JSON.stringify(dto))<40000);
 assert.ok(!/private|birthDate|token|secret/.test(JSON.stringify(dto)));assert.equal(dto.overview.points.value,3000);
 assert.equal(dto.breakdownNextOffset,10);const next=profileProjection(cube,{range:'career',role:'skater'},{playerId:id(50),organisationId:id(1),generation:1,policyRevision:1,breakdownOffset:dto.breakdownNextOffset});assert.equal(next.breakdown[0].seasonId,rows[10].season_id);
});
test('bounded in-flight reads return Retry-After rather than accumulating unlimited work',async()=>{
 let release;const wait=new Promise(r=>release=r),handler=createPlayersHandler({env:playerTestEnv,playerService:{profile:async()=>{await wait;return {schemaVersion:1};}}});
 const results=[];const request=()=>{const r={headers:{},setHeader(k,v){this.headers[k]=v;},status(c){this.code=c;return this;},json(body){this.body=body;}};results.push(r);return handler({method:'GET',headers:{},query:{org:'phm',action:'profile',playerId:id(50)}},r);};
 const pending=Array.from({length:13},()=>request());await new Promise(r=>setImmediate(r));assert.equal(results[12].code,429);assert.equal(results[12].headers['retry-after'],'1');release();await Promise.all(pending);assert.ok(results.slice(0,12).every(r=>r.code===200));
});
test('new routes share the existing serverless function and preserve legacy player-card dispatch',async()=>{
 const v=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url)));assert.ok(v.rewrites.some(r=>r.source==='/api/players'&&r.destination==='/api/game-summary?view=players'));
 assert.ok(v.rewrites.some(r=>r.source==='/api/player-card'&&r.destination==='/api/game-summary?view=player-card'));
 const code=await readFile(new URL('../api/game-summary.js',import.meta.url),'utf8');assert.match(code,/view==='players'/);assert.match(code,/view==='player-card'/);
});
