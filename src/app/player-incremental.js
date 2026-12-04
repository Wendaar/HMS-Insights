import {playerRepository} from '../infrastructure/player-intelligence-repository.js';
import {achievementRepository} from '../infrastructure/player-achievements-repository.js';
import {organizationConfig} from './organizations.js';
import {playerAccessMode} from '../security/player-access.js';
import {neon} from '@neondatabase/serverless';
import {createPlayerIntelligence} from './player-intelligence.js';
// Reuses post-import and the existing daily operational tick. Durable dirty
// generations/leases survive interruption; never called by player reads.
export async function refreshImportedPlayers(analysis,options={}){
 if(Date.now()>=(options.preparationDeadline??Infinity))return {queued:true};
 const env=options.env??process.env,config=organizationConfig('phm',env),org=analysis.game.organizationId;
 const repository=options.playerRepository??playerRepository(options);
 if(playerAccessMode(env)!=='owner'||org.toLowerCase()!==config.id.toLowerCase())return repository.drain(org,{limit:50});
 const playerIds=[...new Set([...(analysis.game.playerStats??[]),...(analysis.game.goalieStats??[]),...(analysis.game.players??[])].map(p=>p.playerId).filter(Boolean))].slice(0,100);
 if(!playerIds.length)return {processed:0};
 if(repository.saveMetadata&&analysis.game.eventSnapshot?.playerMetadataRevision)await repository.saveMetadata(org,(analysis.game.players??[]).filter(p=>p.playerImageUrl).map(p=>({playerId:p.playerId,portraitUrl:p.playerImageUrl,source:'hms-imported-player'})));
 const statistics=await repository.drain(org,{limit:50,playerIds}),ach=options.achievementRepository??achievementRepository(options),started=Date.now();let prepared=0;
 // At most fifty affected people and fifteen seconds, no organization rebuild.
 for(let i=0;i<Math.min(50,playerIds.length)&&Date.now()-started<12000&&Date.now()+1000<(options.preparationDeadline??Infinity);i+=5){const batch=await ach.drain(org,{playerIds:playerIds.slice(i,i+5),orgCode:'PHM',limit:5,timeBudgetMs:Math.max(1000,Math.min(15000-(Date.now()-started),(options.preparationDeadline??Infinity)-Date.now()))});prepared+=batch.saved;if(batch.results.some(r=>!r.saved))break;}
 return {statistics,achievements:prepared};
}
export async function dailyPlayerPreparation(options={}){
 if(Date.now()>=(options.preparationDeadline??Infinity))return {queued:true};
 const env=options.env??process.env;if(playerAccessMode(env)!=='owner'||!(env.HMS_PLAYER_OWNER_ORGANIZATIONS??'').split(',').includes('PHM'))return {enabled:false};
 const config=organizationConfig('phm',env),sql=options.sql??neon(env.DATABASE_URL),repository=playerRepository({...options,sql}),ach=achievementRepository({...options,sql});
 const pressure=(await sql.query("select count(*) filter(where state='active')::int active,count(*) filter(where wait_event_type='Lock' and query_start<now()-interval '3 seconds')::int blocked from pg_stat_activity where datname=current_database()"))[0];if(pressure.active>20||pressure.blocked>0)return {paused:'resource-pressure'};
 const statistics=await repository.drain(config.id,{limit:5}),achievements=await ach.drain(config.id,{limit:5,orgCode:'PHM',timeBudgetMs:10000});
 const season=(await sql.query("select season_id from games where organization_id=$1::uuid and status='FINISHED' order by played_on desc limit 1",[config.id]))[0],rankings=[];

 if(season){const service=createPlayerIntelligence({...options,sql});for(const role of ['skater','goalie']){if(Date.now()+10000>=(options.preparationDeadline??Infinity))break;try{rankings.push({role,...await service.refreshRankings('PHM',{range:'season',seasonId:season.season_id,role})});}catch{rankings.push({role,unavailable:true});}}}
 return {statistics,achievements,rankings};
}
