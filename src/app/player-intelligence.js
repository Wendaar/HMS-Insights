import {createHmac,timingSafeEqual} from 'node:crypto';
import {organizationConfig} from './organizations.js';
import {playerRepository} from '../infrastructure/player-intelligence-repository.js';
import {playerScope,scopeKey,profileProjection,validCount} from '../domain/player-intelligence.js';
import {isGameId} from '../domain/game-summary.js';
import {officialPlayers,rankLeaders} from '../../public/widgets/statistics.js';
import {pointRanks} from '../domain/player-rankings.js';
import {readOfficialStatistics} from './broadcast-league.js';
import {widgetContext} from './widgets.js';
export class PlayerError extends Error{constructor(status,message){super(message);this.status=status;}}
export function playerSecret(org,env){return env[`HMS_${org.code}_PORTAL_ADMIN_SECRET`]||env[`HMS_${org.code}_TOOLS_ADMIN_SECRET`]||env[`HMS_${org.code}_WEBHOOK_SECRET`]||(org.code==='PHM'?env.HMS_WEBHOOK_SECRET:null);}

const officialRankKey=scope=>JSON.stringify({role:scope.role,seasonId:scope.seasonId,groupId:scope.groupId??null,phaseId:scope.phaseId??null});
function rankingItems(players,role,contextTeamId=null){
 const items=[];
 if(role==='skater'){
  const grouped=new Map();for(const p of players){const old=grouped.get(p.id)??{id:p.id,points:0,goals:0,games:0};if(![p.points,p.goals,p.games].every(Number.isFinite))throw new Error('Incomplete ranking population');old.points+=p.points;old.goals+=p.goals;old.games+=p.games;grouped.set(p.id,old);}
  const population=[...grouped.values()].filter(p=>p.games>0),ranks=pointRanks(population);for(const p of population)items.push({playerId:p.id,metric:'points',value:p.points,rank:ranks.get(p.id),population:population.length,basis:'official-person-totals',contextTeamId});
  const starsPopulation=players.filter(p=>p.games>0&&p.stars!==null).length;for(const p of rankLeaders(players,'stars',20000))items.push({playerId:p.id,teamId:p.teamId,team:p.team,metric:'stars',value:p.value,rank:p.rank,population:starsPopulation,basis:'official-player-team',contextTeamId});
 }else for(const metric of ['gaa','savePercentage']){const population=players.filter(p=>p.games>0&&Number.isFinite(p[metric==='gaa'?'gaa':'sv'])).length;for(const p of rankLeaders(players,metric,20000))items.push({playerId:p.id,teamId:p.teamId,team:p.team,metric,value:p.value,rank:p.rank,population,basis:'official-player-team',contextTeamId});}
 return items;
}

const iso=v=>v instanceof Date?v.toISOString():v;
export function createPlayerIntelligence(options={}){
 const env=options.env??process.env,repository=options.playerRepository??playerRepository(options),rankingPending=new Map();
 const orgConfig=org=>organizationConfig(org,env);
 async function resolve(org,input,preview=false){
  const config=orgConfig(org);if(!isGameId(input.playerId))throw new TypeError('Invalid player');
  for(const key of ['organisationId','organizationId'])if(input[key]&&input[key].toLowerCase()!==config.id.toLowerCase())throw new TypeError('Foreign organization');
  const playerId=input.playerId.toLowerCase(),state=await repository.state(config.id,playerId);
  if(!state||!preview&&!state.public)throw new PlayerError(404,'Player is not published.');
  if(Number(state.generation)!==Number(state.cached_generation))throw new PlayerError(503,'Profile is being refreshed.');
  if(!state.projection?.identity)throw new PlayerError(404,'No recorded player history.');
  const scope=playerScope({...input,role:input.role??(state.projection.buckets.some(b=>b.role==='skater')?'skater':'goalie')}),context={playerId,organisationId:config.id.toLowerCase(),generation:Number(state.generation),policyRevision:Number(state.policy_revision),portraitAllowed:state.portrait_allowed,aggregatedAt:iso(state.aggregated_at)};
  const profile=profileProjection(state.projection,scope,{...context,contextConstraints:input._widget?.scope});
  return {config,state,scope,profile,playerId};
 }
 function cursorCodec(config,binding){
  const secret=playerSecret(config,env);if(!secret)throw new PlayerError(503,'Cursor signing is not configured.');
  const sign=value=>createHmac('sha256',secret).update(value).digest('base64url');
  return {encode:last=>{const value=Buffer.from(JSON.stringify({binding,last})).toString('base64url');return value+'.'+sign(value);},decode:token=>{
   if(typeof token!=='string'||token.length>3000)throw new TypeError('Invalid cursor');
   const [value,sig,...extra]=token.split('.'),actual=Buffer.from(sig??''),expected=Buffer.from(sign(value??''));
   if(extra.length||actual.length!==expected.length||!timingSafeEqual(actual,expected))throw new TypeError('Invalid cursor');
   let parsed;try{parsed=JSON.parse(Buffer.from(value,'base64url').toString());}catch{throw new TypeError('Invalid cursor');}
   if(parsed.binding!==binding)throw new PlayerError(409,'Context changed; restart the game log.');
   if(!Array.isArray(parsed.last)||parsed.last.length!==3||!/^\d{4}-\d\d-\d\d$/.test(parsed.last[0])||typeof parsed.last[1]!=='string'||!Number.isFinite(Date.parse(parsed.last[1]))||!isGameId(parsed.last[2]))throw new TypeError('Invalid cursor');return parsed.last;
  }};
 }
 return {
  repository,
  async profile(org,input,{preview=false}={}){return (await resolve(org,input,preview)).profile;},
  async search(org,input,{preview=false}={}){
   const config=orgConfig(org),q=String(input.q??'').trim();if(q.length<2||q.length>80)throw new TypeError('Enter at least two characters');
   const offset=Number(input.offset??0),limit=Number(input.limit??20);if(!Number.isInteger(offset)||offset<0||offset>1000||!Number.isInteger(limit)||limit<1||limit>50)throw new TypeError('Invalid page');
   const scope=playerScope(input);if(!input.role)delete scope.role;
   const rows=await repository.search(config.id,q,{offset,limit,manage:preview,scope});
   return {schemaVersion:1,items:rows.slice(0,limit).map(r=>({playerId:r.player_id,name:r.name,team:r.team,...(preview?{published:r.public,revision:Number(r.revision)}:{})})),nextOffset:rows.length>limit?offset+limit:null};
  },
  async games(org,input,{preview=false}={}){
   const {config,scope,profile,playerId}=await resolve(org,input,preview),limit=Number(input.limit??20);
   if(!Number.isInteger(limit)||limit<1||limit>50)throw new TypeError('Invalid page');
   const codec=cursorCodec(config,JSON.stringify([config.id,playerId,scopeKey(scope),profile.generation,profile.policyRevision]));
   const rows=await repository.games(config.id,playerId,scope,{limit,last:input.cursor?codec.decode(input.cursor):null}),items=rows.slice(0,limit);
   return {schemaVersion:1,generation:profile.generation,items:items.map(r=>({gameId:r.game_id,date:r.played_on,team:r.fact.team,opponent:r.fact.opponent,score:r.fact.score,result:r.fact.result,goals:r.fact.goals??null,assists:r.fact.assists??null,pim:r.fact.pim??null,saves:r.fact.saves??null,ga:r.fact.ga??null,reportUrl:'/game-center/'+r.game_id})),nextCursor:rows.length>limit?codec.encode([items.at(-1).played_on,items.at(-1).started_at,items.at(-1).game_id]):null};
  },
  async rankings(org,input,{preview=false}={}){
   const {config,scope,playerId}=await resolve(org,input,preview);
   if(!scope.seasonId)return {schemaVersion:1,state:'unavailable',reason:'season-required',items:[]};
   let cached=await repository.rankings(config.id,officialRankKey(scope),scope.role,{playerId,teamId:scope.teamId});
   if(!cached){
    const proof=await repository.rankings(config.id,officialRankKey(scope),scope.role,{proof:true}),key=config.id+officialRankKey(scope);
    if(proof?.projection.verifiedScope&&proof.projection.verifiedTeamIds){
     if(!rankingPending.has(key)){
      if(rankingPending.size>=4)throw new PlayerError(503,'Rankings busy; retry shortly.');
      const task=this.refreshRankings(org,scope,{organization:config,scope:proof.projection.verifiedScope,directory:{teams:proof.projection.verifiedTeamIds.map(id=>({id}))}}).finally(()=>rankingPending.delete(key));rankingPending.set(key,task);
     }
     await rankingPending.get(key);cached=await repository.rankings(config.id,officialRankKey(scope),scope.role,{playerId,teamId:scope.teamId});
    }
   }
   return cached?{schemaVersion:1,state:'known',source:'HMS official table',asOf:iso(cached.refreshed_at),minGames:cached.projection.minGames,ruleVersion:cached.projection.ruleVersion,truncated:cached.projection.items.length>50,scope,items:cached.projection.items.filter(p=>p.playerId===playerId&&(p.contextTeamId??null)===(scope.teamId??null)).slice(0,50)}:{schemaVersion:1,state:'unavailable',reason:'official-table-not-refreshed',items:[]};
  },
  async contexts(org,input,{preview=false}={}){
   const {state}=await resolve(org,input,preview),offset=Number(input.offset??0);if(!Number.isInteger(offset)||offset<0||offset>1000)throw new TypeError('Invalid context page');
   const rows=state.projection.buckets.filter(b=>!input._widget||['competitionId','seasonId','groupId','phaseId','teamId'].every(k=>!input._widget.scope[k]||b[k]===input._widget.scope[k]));
   const keys=['competitionId','seasonId','groupId','phaseId','teamId','role','competition','season','group','phase','team'];
   return {schemaVersion:1,items:rows.slice(offset,offset+50).map(b=>Object.fromEntries(keys.map(k=>[k,b[k]]))),nextOffset:rows.length>offset+50?offset+50:null};
  },
  async breakdown(org,input,{preview=false}={}){
   const {profile,state,scope}=await resolve(org,input,preview),offset=Number(input.offset??0);if(!Number.isInteger(offset)||offset<0||offset>1000)throw new TypeError('Invalid breakdown page');
   const all=profileProjection(state.projection,scope,{playerId:profile.identity.playerId,organisationId:profile.scope.organisationId,generation:profile.generation,policyRevision:profile.policyRevision,breakdownOffset:offset});
   return {schemaVersion:1,items:all.breakdown,nextOffset:all.breakdownNextOffset};
  },
  async refreshRankings(org,input,verifiedContext=null){
   const scope=playerScope(input);if(!scope.seasonId)throw new TypeError('Season required');
   const context=verifiedContext??await (options.widgetContext??widgetContext)(org,scope,options),generation=await repository.orgGeneration(context.organization.id),rows=await readOfficialStatistics(context.scope,scope.role,options),allowed=new Set(context.directory.teams.map(t=>t.id));
   const players=officialPlayers(rows);if(context.directory.membershipComplete===false||players.length!==rows.length||players.some(p=>!allowed.has(p.teamId)))throw new Error('Incomplete ranking population');
   if(scope.role==='goalie'){
    const raw=new Map(rows.map(r=>[String(r.PlayerId).toLowerCase()+'|'+String(r.TeamId).toLowerCase(),r]));
    for(const p of players){const r=raw.get(p.id+'|'+p.teamId),saves=validCount(r?.Svs),ga=validCount(r?.GA),shots=saves!==null&&ga!==null?saves+ga:null;
     // New profiles never treat an official default 0/100 as a real rate when
     // shots are zero/unknown. Preserve the official rounding only if counts agree.
     if(!(shots>0)||p.sv===null||Math.abs(p.sv-100*saves/shots)>.1)p.sv=null;
    }
   }
   const byTeam=new Map();for(const p of players){if(!byTeam.has(p.teamId))byTeam.set(p.teamId,[]);byTeam.get(p.teamId).push(p);}
   const items=[...rankingItems(players,scope.role),...[...byTeam].flatMap(([teamId,people])=>rankingItems(people,scope.role,teamId))];
   const refreshed=await repository.saveRankings(context.organization.id,officialRankKey(scope),scope.role,{minGames:1,ruleVersion:'shared-rankings-v1',items,verifiedScope:context.scope,verifiedTeamIds:[...allowed]},generation);return {refreshed,population:players.length};
  }
 };
}
