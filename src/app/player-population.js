import {playerModelVersion} from '../domain/player-intelligence.js';
import {recordedRepairInventory,repairRecordedSourcePage,repairPendingSQL,rollbackRecordedSource} from './player-recorded-repair.js';
import {neon} from '@neondatabase/serverless';
import {organizationConfig} from './organizations.js';
import {playerRepository,playerNamespace} from '../infrastructure/player-intelligence-repository.js';
import {achievementRepository} from '../infrastructure/player-achievements-repository.js';
import {performanceVersion} from '../domain/player-performance.js';
import {achievementVersion} from '../domain/player-achievements.js';
import {isGameId} from '../domain/game-summary.js';
import {playerHistoryError} from '../domain/player-history-error.js';
import {createPlayerIntelligence} from './player-intelligence.js';
// Operator only. Durable generations/jobs and a private checkpoint reuse the
// existing DB; no public read, new scheduler, upstream history or schema DDL.
export async function preparePlayerPopulation(org,input,options={}){
 try{return await runPlayerPopulation(org,input,options);}catch(error){if(input.operation==='players'&&!(error instanceof TypeError))throw playerHistoryError(error);throw error;}
}
async function runPlayerPopulation(org,input,options={}){
 const batchSize=input.batchSize??5;if(input.operation==='players'&&(!Number.isSafeInteger(batchSize)||batchSize<1||batchSize>5))throw new TypeError('Preparation batch size must be 1–5');
 if(input.playerIds!==undefined&&(!Array.isArray(input.playerIds)||input.playerIds.length<1||input.playerIds.length>2||new Set(input.playerIds).size!==input.playerIds.length||!input.playerIds.every(isGameId)))throw new TypeError('Explicit pair required');
 const env=options.env??process.env,config=organizationConfig(org,env),started=Date.now(),metrics={queries:0,transactions:0,bytes:0,sqlMs:0,upstream:0};
 if(input.seasonId!==undefined&&!isGameId(input.seasonId))throw new TypeError('Invalid season');
 const db=options.sql??neon(env.DATABASE_URL),sql={query:async(t,v=[])=>{if(metrics.queries>=100||Date.now()-started>20000||metrics.bytes>20000000)throw Error('Population batch budget');metrics.queries++;metrics.transactions++;const s=performance.now(),rows=await db.query(t,v);metrics.sqlMs+=performance.now()-s;metrics.bytes+=Buffer.byteLength(JSON.stringify(rows))+Buffer.byteLength(JSON.stringify(v));return rows;}},repo=playerRepository({env,sql}),ach=achievementRepository({...options,env,sql});
 const done=data=>({...data,metrics:{...metrics,elapsedMs:Date.now()-started}});
 if(input.operation==='repair-rollback')return done(await rollbackRecordedSource(config,input,{sql}));
 if(input.operation==='repair-inventory')return done(await recordedRepairInventory(config,{sql}));
 if(['repair-source-page','repair-players'].includes(input.operation)){
  const pressure=(await sql.query("select count(*) filter(where state='active')::int active,count(*) filter(where wait_event_type='Lock' and query_start<now()-interval '3 seconds')::int blocked from pg_stat_activity where datname=current_database()"))[0];if(pressure.active>20||pressure.blocked>0)throw Error('Shared resource pressure; repair paused');
  if(input.operation==='repair-source-page'){
   const fetchImpl=async(...args)=>{if(++metrics.upstream>1)throw Error('One game metadata read per batch');const response=await(options.fetchImpl??fetch)(...args);if(!response.ok||!response.body?.getReader)return response;const reader=response.body.getReader(),chunks=[];let bytes=0;try{for(;;){const part=await reader.read();if(part.done)break;bytes+=part.value.byteLength;metrics.bytes+=part.value.byteLength;if(bytes>4000000||metrics.bytes>20000000)throw Error('Repair source byte bound');chunks.push(Buffer.from(part.value));}}finally{await reader.cancel().catch(()=>{});}return new Response(Buffer.concat(chunks),{status:response.status,headers:response.headers});};
   return done(await repairRecordedSourcePage(config,input,{...options,sql,fetchImpl}));
  }
  if(!Number.isInteger(batchSize)||batchSize<1||batchSize>2)throw new TypeError('Repair preparation batch size 1–2');
  const rows=await sql.query(`select s.player_id from player_intelligence_state s left join player_achievement_jobs j using(organization_id,player_id) where s.organization_id=$1::uuid and s.attempts<5 and s.retry_after<=now() and coalesce(j.attempts,0)<5 and (j.lease_until is null or j.lease_until<now()) and ${repairPendingSQL} and ($6::uuid[] is null or s.player_id=any($6::uuid[])) order by s.player_id limit $5`,[config.id,playerModelVersion,performanceVersion,achievementVersion,batchSize,input.playerIds??null]);
  const playerIds=rows.map(r=>r.player_id);if(!playerIds.length)return done({processed:0});
  const statistics=await repo.drain(config.id,{limit:batchSize,playerIds}),achievements=await ach.drain(config.id,{limit:batchSize,playerIds,orgCode:config.code,timeBudgetMs:Math.max(1000,19000-(Date.now()-started))});
  return done({processed:playerIds.length,playerIds,statistics,achievements});
 }

 if(['catalog','history-page'].includes(input.operation)){
  const pressure=(await sql.query("select count(*) filter(where state='active')::int active,count(*) filter(where wait_event_type='Lock' and query_start<now()-interval '3 seconds')::int blocked from pg_stat_activity where datname=current_database()"))[0];if(pressure.active>20||pressure.blocked>0)throw Error('Shared resource pressure; history stopped');
  const fetchImpl=async(...args)=>{if(++metrics.upstream>8)throw Error('History upstream bound');const response=await(options.fetchImpl??fetch)(...args);if(!response.ok)return response;const reader=response.body?.getReader();if(!reader)return response;let bytes=0;const chunks=[];try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>4000000||metrics.bytes+bytes>20000000)throw Error('History source byte bound');chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}metrics.bytes+=bytes;return new Response(Buffer.concat(chunks),{status:response.status,headers:response.headers});};
  const {preparePlayerCatalog,preparePlayerHistoryPage}=await import('./player-history.js');return done(await (input.operation==='catalog'?preparePlayerCatalog:preparePlayerHistoryPage)(config,input,{...options,env,sql,db,metrics,fetchImpl}));
 }
 if(input.operation==='publish-prepared'){
  if(input.publicationApproved!==true||typeof input.portraitAllowed!=='boolean')throw new TypeError('Explicit publication approval required');
  const pressure=(await sql.query("select count(*) filter(where state='active')::int active,count(*) filter(where wait_event_type='Lock' and query_start<now()-interval '3 seconds')::int blocked from pg_stat_activity where datname=current_database()"))[0];if(pressure.active>20||pressure.blocked>0)throw Error('Shared resource pressure; publication stopped');
  const rows=await sql.query(`insert into player_intelligence_publications(namespace,organization_id,player_id,public,portrait_allowed)
   select $1,s.organization_id,s.player_id,true,$5 from player_intelligence_state s join player_achievement_jobs j using(organization_id,player_id)
   where s.organization_id=$2::uuid and s.generation=s.cached_generation and j.cached_generation=s.generation and j.cached_source_generation=j.source_generation and j.model_version=$4
   and exists(select 1 from player_intelligence_modules m where m.organization_id=s.organization_id and m.player_id=s.player_id and m.generation=s.generation and m.model_version=$3)
   and not exists(select 1 from player_intelligence_publications p where p.namespace=$1 and p.organization_id=s.organization_id and p.player_id=s.player_id)
   order by s.player_id limit 50 on conflict do nothing returning player_id`,[playerNamespace(env),config.id,performanceVersion,achievementVersion,input.portraitAllowed]);
  return done({published:rows.length,done:rows.length<50});
 }
 if(input.operation==='inventory'){
  const seasons=await sql.query(`select g.season_id,g.season_name,max(g.played_on)::text latest,count(*)::int games,min(g.played_on)::text earliest,
   (select count(distinct p.player_id)::int from player_game_stats p join games x using(game_id) where x.organization_id=$1::uuid and x.season_id=g.season_id) skaters,
   (select count(distinct p.player_id)::int from goalie_game_stats p join games x using(game_id) where x.organization_id=$1::uuid and x.season_id=g.season_id) goalies
   from games g where g.organization_id=$1::uuid and g.status='FINISHED' group by g.season_id,g.season_name order by latest desc limit 50`,[config.id]);
  const counts=await sql.query(`select count(*)::int eligible,count(*) filter(where s.generation=s.cached_generation and exists(select 1 from player_intelligence_modules m where m.organization_id=s.organization_id and m.player_id=s.player_id and m.generation=s.generation and m.model_version=$2) and j.cached_generation=s.generation and j.cached_source_generation=j.source_generation and j.model_version=$3)::int prepared,count(*) filter(where s.attempts>=5 or j.attempts>=5)::int unavailable from player_intelligence_state s left join player_achievement_jobs j using(organization_id,player_id) where s.organization_id=$1::uuid and exists(select 1 from player_intelligence_facts f where f.organization_id=s.organization_id and f.player_id=s.player_id and ($4::uuid is null or f.season_id=$4::uuid))`,[config.id,performanceVersion,achievementVersion,input.seasonId??null]);
  const storage=await sql.query("select current_database() db,current_user username,pg_database_size(current_database())::bigint database_bytes,(select count(*)::int from pg_stat_activity where datname=current_database() and state='active') active_sessions,(select count(*)::int from pg_stat_activity where datname=current_database() and wait_event_type='Lock' and query_start<now()-interval '3 seconds') blocked_sessions");return done({seasons,...counts[0],pending:counts[0].eligible-counts[0].prepared,resources:storage[0]});
 }
 if(!isGameId(input.seasonId))throw new TypeError('Explicit season required');
 const owned=await sql.query('select 1 from games where organization_id=$1::uuid and season_id=$2::uuid limit 1',[config.id,input.seasonId]);if(!owned.length)throw new TypeError('Foreign season');
 const pressure=(await sql.query("select count(*) filter(where state='active')::int active,count(*) filter(where wait_event_type='Lock' and query_start<now()-interval '3 seconds')::int blocked from pg_stat_activity where datname=current_database()"))[0];if(pressure.active>20||pressure.blocked>0)throw Error('Shared resource pressure; preparation stopped');
 if(input.operation==='evidence'){const {refreshPlayerGameEvidence,refreshRecordedPlayerFact}=await import('./player-source-sync.js');return done(await (input.playerIds?refreshRecordedPlayerFact:refreshPlayerGameEvidence)(config,input,{...options,env,sql,repository:repo,statisticalOnly:input.statisticalOnly===true,fetchImpl:async(...args)=>{if(++metrics.upstream>1)throw Error('One metadata source per batch');const response=await(options.fetchImpl??fetch)(...args);if(!response.ok||!response.body?.getReader)return response;const reader=response.body.getReader(),chunks=[];let bytes=0;try{for(;;){const part=await reader.read();if(part.done)break;bytes+=part.value.byteLength;if(bytes>4000000||metrics.bytes+bytes>20000000)throw Error('Metadata byte bound');chunks.push(Buffer.from(part.value));}}finally{await reader.cancel().catch(()=>{});}metrics.bytes+=bytes;return new Response(Buffer.concat(chunks),{status:response.status,headers:response.headers});}}));}
 if(input.operation==='rankings'){
  if(!['skater','goalie'].includes(input.role))throw new TypeError('Ranking role');
  const service=createPlayerIntelligence({...options,env,sql,fetchImpl:async(...args)=>{if(++metrics.upstream>4)throw Error('Ranking upstream bound');return (options.fetchImpl??fetch)(...args);}});
  // Verify season/team ownership from existing canonical imports, rather than
  // fan out through every HMS competition/group and optional branding endpoint.
  // The full official table must still contain only these verified team IDs.
  const seasons=await sql.query('select distinct competition_id from games where organization_id=$1::uuid and season_id=$2::uuid limit 2',[config.id,input.seasonId]);if(seasons.length!==1)throw Error('Ambiguous canonical season');
  const teams=await sql.query('select home_team_id as id from games where organization_id=$1::uuid and season_id=$2::uuid union select away_team_id as id from games where organization_id=$1::uuid and season_id=$2::uuid limit 2001',[config.id,input.seasonId]);if(teams.length>2000)throw Error('Canonical team bound');
  return done(await service.refreshRankings(config.code,{range:'season',seasonId:input.seasonId,role:input.role},{organization:config,scope:{organisationId:config.id,seasonId:input.seasonId,competitionId:seasons[0].competition_id},directory:{teams}}));
 }
 if(input.operation==='bootstrap'){
  const slug='season-'+input.seasonId,old=(await sql.query("select draft,revision from hms_tool_instances where tool='player-preparation' and organization=$1 and slug=$2",[config.code,slug]))[0],after=old?.draft.afterGame??null;
  if(old?.draft.bootstrapDone)return done({processed:0,done:true});
  const games=await sql.query("select game_id from games where organization_id=$1::uuid and season_id=$2::uuid and status='FINISHED' and ($3::uuid is null or game_id>$3::uuid) order by game_id limit 5",[config.id,input.seasonId,after]);
  for(const g of games)await sql.query('select player_intelligence_refresh_game($1::uuid)',[g.game_id]);
  const progress={seasonId:input.seasonId,afterGame:games.at(-1)?.game_id??after,bootstrapDone:games.length<5,games:(old?.draft.games??0)+games.length};
  const saved=old?await sql.query("update hms_tool_instances set draft=$3::jsonb,revision=revision+1,updated_at=now() where tool='player-preparation' and organization=$1 and slug=$2 and revision=$4 returning revision",[config.code,slug,JSON.stringify(progress),old.revision]):await sql.query("insert into hms_tool_instances(tool,organization,slug,draft) values('player-preparation',$1,$2,$3::jsonb) on conflict do nothing returning revision",[config.code,slug,JSON.stringify(progress)]);if(!saved.length)throw Error('Concurrent operator checkpoint; retry');return done({processed:games.length,done:progress.bootstrapDone,progress});
 }
 if(input.operation!=='players')throw new TypeError('Unknown population operation');
 const selected=await sql.query(`select s.player_id from player_intelligence_state s left join player_achievement_jobs j using(organization_id,player_id) where s.organization_id=$1::uuid and ($6::uuid[] is null or s.player_id=any($6::uuid[])) and s.attempts<5 and s.retry_after<=now() and coalesce(j.attempts,0)<5 and (j.lease_until is null or j.lease_until<now()) and exists(select 1 from player_intelligence_facts f where f.organization_id=s.organization_id and f.player_id=s.player_id and f.season_id=$2::uuid) and (s.generation<>s.cached_generation or not exists(select 1 from player_intelligence_modules m where m.organization_id=s.organization_id and m.player_id=s.player_id and m.generation=s.generation and m.model_version=$3) or j.cached_generation is distinct from s.generation or j.cached_source_generation is distinct from j.source_generation or j.model_version is distinct from $4) order by s.player_id limit $5`,[config.id,input.seasonId,performanceVersion,achievementVersion,batchSize,input.playerIds??null]);
 const playerIds=selected.map(p=>p.player_id);if(!playerIds.length)return done({processed:0});const statistics=await repo.drain(config.id,{limit:batchSize,playerIds}),achievements=await ach.drain(config.id,{limit:batchSize,playerIds,orgCode:config.code,timeBudgetMs:Math.max(1000,19000-(Date.now()-started))});
 return done({processed:playerIds.length,statistics,achievements});
}
