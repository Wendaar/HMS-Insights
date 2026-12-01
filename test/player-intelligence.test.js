import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {playerRepository,playerNamespace} from '../src/infrastructure/player-intelligence-repository.js';
import {createPlayerIntelligence} from '../src/app/player-intelligence.js';
import {createPlayersHandler} from '../src/web/players-handler.js';
import {aggregatePlayerFacts,playerScope} from '../src/domain/player-intelligence.js';
export const id=n=>`${String(n).padStart(8,'0')}-1111-4111-8111-111111111111`;
export const playerTestEnv={HMS_PHM_ORGANIZATION_ID:id(1),HMS_EUCHL_ORGANIZATION_ID:id(2),HMS_PHM_PORTAL_ADMIN_SECRET:'test-only',HMS_EUCHL_PORTAL_ADMIN_SECRET:'euchl-test'};
export async function playerDatabase(){
 const pg=new PGlite();for(const f of ['001_mvp.sql','002_media_context.sql','005_game_event_snapshot.sql'])await pg.exec(await readFile(new URL('../db/migrations/'+f,import.meta.url),'utf8'));
 await pg.exec(`alter table games add column competition_name text,add column season_name text,add column group_name text,add column phase_name text,add column score_was_overridden boolean default false;`);
 await pg.exec(await readFile(new URL('../db/migrations/009_player_intelligence.sql',import.meta.url),'utf8'));
 const sql={query:async(t,v=[])=>(await pg.query(t,v)).rows};return {pg,sql,repo:playerRepository({sql,env:playerTestEnv})};
}
export async function insertPlayerGame(pg,{game=100,org=1,team=20,season=10,player=50,goals=2,goalie=false,sparse=false,photo=null}={}){
 const roster=[{id:id(player),teamId:id(team),isGoalie:goalie,name:goalie?'Matěj Brankář':'Štěpán Hokejista',number:27,position:goalie?'G':'F',imageUrl:photo}];
 await pg.transaction(async tx=>{
  await tx.query(`insert into games(game_id,organization_id,competition_id,season_id,group_id,phase_id,status,played_on,started_at,home_team_id,away_team_id,home_team_name,away_team_name,home_score,away_score,competition_name,season_name,group_name,phase_name,event_snapshot) values($1,$2,$3,$4,$5,$6,'FINISHED','2026-10-10','2026-10-10 18:00',$7,$8,'HMS Wolves','HMS Bears',2,1,'HMS Cup','2026/27','Division A','Regular',$9)`,[id(game),id(org),id(11),id(season),id(30),id(40),id(team),id(21),JSON.stringify({collections:{goals:!sparse,saves:!sparse,penalties:!sparse},roster})]);
  await tx.query(`insert into team_game_stats(game_id,team_id,team_name,side,goals,goals_against,score_difference,lineup_size,result,primary_color) values($1,$2,'HMS Wolves','HOME',2,1,1,1,'WIN','#167b89')`,[id(game),id(team)]);
  if(!goalie)await tx.query(`insert into player_game_stats(game_id,player_id,team_id,player_name,goals,assists,pim,player_image_url) values($1,$2,$3,'Štěpán Hokejista',$4,1,0,$5)`,[id(game),id(player),id(team),goals,photo]);
 });
}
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
