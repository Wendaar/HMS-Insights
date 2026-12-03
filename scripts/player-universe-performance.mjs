// Reproducible local SQL/contract budgets, not a hosted Neon/Vercel benchmark.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {spawnSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {PGlite} from '@electric-sql/pglite';
import {playerDatabase,insertPlayerGame,id,playerTestEnv} from './player-test-support.mjs';
import {createPlayerIntelligence} from '../src/app/player-intelligence.js';
import {playerRepository} from '../src/infrastructure/player-intelligence-repository.js';
const snapshot='artifacts/player-universe/performance-db.tar.gz';
if(process.argv.includes('--cold')){
 const started=performance.now(),pg=new PGlite({loadDataDir:new Blob([await readFile(snapshot)])});await pg.waitReady;
 const repo=playerRepository({sql:{query:async(t,v)=>(await pg.query(t,v)).rows},env:playerTestEnv}),s=createPlayerIntelligence({env:playerTestEnv,playerRepository:repo});
 const p=await s.profile('phm',{playerId:id(50)});assert.equal(p.overview.appearances.value,1000);console.log(JSON.stringify({ms:performance.now()-started}));await pg.close();
}else{
 const {pg,sql,repo}=await playerDatabase();let queries=0;
 const countedRepo=playerRepository({sql:{query:(t,v)=>{queries++;return sql.query(t,v);}},env:playerTestEnv}),s=createPlayerIntelligence({env:playerTestEnv,playerRepository:countedRepo,fetchImpl:()=>{throw Error('Unexpected upstream request');}}),cases=[];
 const summary=values=>{const a=[...values].sort((a,b)=>a-b);return {p50:a[Math.floor(a.length*.5)],p95:a[Math.floor(a.length*.95)],max:a.at(-1)};};
 try{
  await insertPlayerGame(pg);await repo.drain(id(1));await repo.updatePublication(id(1),id(50),{revision:0,public:true,portraitAllowed:false});
  let previous=1;
  for(const count of [1,100,1000]){
   if(count>1)await pg.transaction(async tx=>{
    await tx.query(`insert into games select (lpad((1000+i)::text,8,'0')||'-1111-4111-8111-111111111111')::uuid,organization_id,competition_id,season_id,group_id,phase_id,status,played_on,started_at,home_team_id,away_team_id,home_team_name,away_team_name,home_score,away_score,created_at,updated_at,group_color,group_logo_url,venue_id,venue_name,venue_logo_url,competition_name,season_name,group_name,phase_name,score_was_overridden,event_snapshot from games cross join generate_series($1::int,$2::int) i where game_id=$3`,[previous,count-1,id(100)]);
    await tx.query(`insert into player_game_stats(game_id,player_id,team_id,player_name,goals,assists,pim) select game_id,$1,$2,'Štěpán Hokejista',2,1,0 from games where game_id<>$3 on conflict do nothing`,[id(50),id(20),id(100)]);
    await tx.query(`insert into team_game_stats(game_id,team_id,team_name,side,goals,goals_against,score_difference,lineup_size,result) select game_id,$1,'HMS Wolves','HOME',2,1,1,1,'WIN' from games where game_id<>$2 on conflict do nothing`,[id(20),id(100)]);
   });
   const aggregateStarted=performance.now();await repo.drain(id(1));const aggregateMs=performance.now()-aggregateStarted;
   const times=[],logs=[];queries=0;
   for(let batch=0;batch<20;batch++)await Promise.all(Array.from({length:10},async()=>{let start=performance.now();const p=await s.profile('phm',{playerId:id(50)});times.push(performance.now()-start);assert.equal(p.overview.appearances.value,count);assert.ok(Buffer.byteLength(JSON.stringify(p))<40000);start=performance.now();const log=await s.games('phm',{playerId:id(50)});logs.push(performance.now()-start);assert.ok(log.items.length<=20);}));
   cases.push({games:count,warmProfile:summary(times),warmLog:summary(logs),sqlQueries:queries,profileReads:200,logReads:200,upstreamReads:0,aggregationMs:aggregateMs});previous=count;
  }
  await mkdir('artifacts/player-universe',{recursive:true});const dump=await pg.dumpDataDir();await writeFile(snapshot,new Uint8Array(await dump.arrayBuffer()));
  const cold=[];for(let n=0;n<20;n++){const start=performance.now(),child=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--cold'],{encoding:'utf8'});if(child.status!==0)throw Error(child.stderr.slice(-2000));cold.push({processMs:performance.now()-start,...JSON.parse(child.stdout)});}
  let upstream=0;const official=Array.from({length:20000},(_,i)=>({PlayerId:i?id(20000+i):id(50),TeamId:id(20),FirstName:'Test',LastName:'Player '+i,GP:5,G:1,A:1,P:2,Stars:i%3}));
  const rankingService=createPlayerIntelligence({env:playerTestEnv,playerRepository:countedRepo,widgetContext:async()=>({organization:{id:id(1)},scope:{seasonId:id(10)},directory:{teams:[{id:id(20)}]}}),fetchImpl:async()=>{upstream++;return {ok:true,json:async()=>official};}});
  const rankingStart=performance.now();await rankingService.refreshRankings('phm',{seasonId:id(10)});const prepareMs=performance.now()-rankingStart,times=[];queries=0;
  for(let batch=0;batch<20;batch++)await Promise.all(Array.from({length:10},async()=>{const start=performance.now(),r=await rankingService.rankings('phm',{playerId:id(50),seasonId:id(10)});times.push(performance.now()-start);assert.ok(r.items.length);assert.ok(Buffer.byteLength(JSON.stringify(r))<60000);}));assert.equal(upstream,1);
  const report={environment:'local Windows Node/PGlite; cold restores a persistent cache in 20 separate Node processes; no Neon/network/platform cold-start claim',cases,coldProcess:summary(cold.map(x=>x.processMs)),coldDatabaseAndFirstRead:summary(cold.map(x=>x.ms)),officialPopulation:{rows:20000,prepareMs,warm:summary(times),reads:200,sqlQueries:queries,initialUpstreamReads:upstream,warmUpstreamReads:0}};
  await writeFile('artifacts/player-universe/performance.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 }finally{await pg.close();}
}
