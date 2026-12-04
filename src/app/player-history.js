import {controlContextCatalog} from './control-context.js';
import {backfillFinishedGamesPage} from './backfill-finished-games.js';
import {processFinishedGame} from './process-finished-game.js';
import {persistAnalysisPostgres} from '../infrastructure/postgres-repository.js';
import {hmsConfigFromEnv} from '../hms/client.js';
import {isGameId} from '../domain/game-summary.js';
import {isDeepStrictEqual} from 'node:util';
import {playerHistoryError} from '../domain/player-history-error.js';
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase();
const read=async(sql,org,slug)=>(await sql.query("select draft,revision from hms_tool_instances where tool='player-preparation' and organization=$1 and slug=$2",[org,slug]))[0];
async function save(sql,org,slug,draft,old){
 const rows=old?await sql.query("update hms_tool_instances set draft=$3::jsonb,revision=revision+1,updated_at=now() where tool='player-preparation' and organization=$1 and slug=$2 and revision=$4 returning revision",[org,slug,JSON.stringify(draft),old.revision]):await sql.query("insert into hms_tool_instances(tool,organization,slug,draft) values('player-preparation',$1,$2,$3::jsonb) on conflict do nothing returning revision",[org,slug,JSON.stringify(draft)]);
 if(!rows.length)throw Error('Concurrent preparation checkpoint');
}
export async function preparePlayerCatalog(config,input,options){
 const {sql}=options,catalog=await (options.controlContextCatalog??controlContextCatalog)(config.code,options);
 if(catalog.org!==config.code||catalog.source!=='hms-and-imported-seasons'||!Array.isArray(catalog.items)||catalog.items.length>300)throw Error('Full HMS catalog unavailable; existing snapshot retained');
 const items=catalog.items.map(({seasonId,competitionId,competition,season})=>{if(!isGameId(seasonId)||!isGameId(competitionId)||!competition||!season)throw Error('Invalid catalog entry');return {seasonId,competitionId,competition,season};});
 const old=await read(sql,config.code,'scope-catalog'),defaultSeasonId=input.defaultSeasonId??old?.draft.defaults?.seasonId;
 const selected=items.find(s=>same(s.seasonId,defaultSeasonId));if(!selected)throw new TypeError('Explicit owned default season required');
 const body={schemaVersion:1,organizationId:config.id.toLowerCase(),items,defaults:{seasonId:selected.seasonId,competitionId:selected.competitionId},source:catalog.source};
 const {asOf,...previous}=old?.draft??{};if(isDeepStrictEqual(previous,body))return {saved:false,seasons:items.length,competitions:new Set(items.map(s=>s.competitionId)).size};
 await save(sql,config.code,'scope-catalog',{...body,asOf:new Date().toISOString()},old);return {saved:true,seasons:items.length,competitions:new Set(items.map(s=>s.competitionId)).size};
}
// One source page/game per operator request. Existing canonical importer and
// durable dirty queues remain authoritative; public reads never call this.
export async function preparePlayerHistoryPage(config,input,options){
 try{return await runPlayerHistoryPage(config,input,options);}catch(error){if(error instanceof TypeError)throw error;throw playerHistoryError(error);}
}
async function runPlayerHistoryPage(config,input,options){
 const {sql,db,metrics}=options,catalog=(await read(sql,config.code,'scope-catalog'))?.draft;
 if(!catalog||catalog.organizationId!==config.id.toLowerCase()||!catalog.items.some(s=>same(s.seasonId,input.seasonId)))throw new TypeError('Unknown owned catalog season');
 const slug='history-'+input.seasonId,old=await read(sql,config.code,slug);if(old?.draft.done)return {...old.draft,processed:0,skipped:0};
 let skipped=0,failureDiagnostic;const scoped={...options,config:{...hmsConfigFromEnv({...options.env,HMS_API_TOKEN:config.token}),timeoutMs:5000,retries:0},organizationId:config.id,expectedOrganizationId:config.id,seasonId:input.seasonId,skip:old?.draft.nextSkip??0,limit:1,intervalMs:0,refreshPlayers:false};
 const transactional={query:(text,values=[])=>({text,values}),transaction:async queries=>{
  if(queries.length+metrics.queries>100)throw Error('History SQL bound');metrics.queries+=queries.length;metrics.transactions++;metrics.bytes+=Buffer.byteLength(JSON.stringify(queries));if(metrics.bytes>20000000)throw Error('History byte bound');const start=performance.now();const rows=await db.transaction(queries.map(q=>db.query(q.text,q.values)));metrics.sqlMs+=performance.now()-start;metrics.bytes+=Buffer.byteLength(JSON.stringify(rows));return rows;
 }};
 scoped.processGame=async gameId=>{
  try{
  if(!isGameId(gameId))throw Error('Invalid source game');
  const known=(await sql.query('select organization_id,season_id from games where game_id=$1::uuid',[gameId]))[0];
  if(known){if(!same(known.organization_id,config.id)||!same(known.season_id,input.seasonId))throw Error('Foreign canonical game');skipped++;return;}
  return await (options.processHistoryGame??processFinishedGame)(gameId,{...scoped,persist:async analysis=>{
   if(!same(analysis.game.organizationId,config.id)||!same(analysis.game.seasonId,input.seasonId))throw Error('Foreign historical analysis');
   return persistAnalysisPostgres(analysis,{...options,sql:transactional,ensureSchema:false,refreshSeasonInsights:false,refreshRankingInsight:false});
  }});
  }catch(error){failureDiagnostic=playerHistoryError(error,gameId);throw error;}
 };
 const result=await (options.backfillHistoryPage??backfillFinishedGamesPage)(scoped);if(result.failed)throw failureDiagnostic??playerHistoryError(result.failures?.[0]?.error,result.failures?.[0]?.gameId);
 const draft={seasonId:input.seasonId,nextSkip:result.nextSkip,done:result.done,imported:(old?.draft.imported??0)+result.processed-skipped,existing:(old?.draft.existing??0)+skipped,updatedAt:new Date().toISOString()};
 await save(sql,config.code,slug,draft,old);return {...draft,processed:result.processed-skipped,skipped};
}
