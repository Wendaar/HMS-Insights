import {recordedPlayerFact} from '../domain/player-recorded-fact.js';
import {verifiedGameStars} from '../domain/player-source-evidence.js';
import {achievementService} from './player-achievements.js';
import {sportingImage} from '../../public/game-report-media.js';
import {createHmac,timingSafeEqual} from 'node:crypto';
import {organizationConfig} from './organizations.js';
import {playerRepository} from '../infrastructure/player-intelligence-repository.js';
import {playerScope,scopeKey,profileProjection,validCount,dimensions,playerModelVersion} from '../domain/player-intelligence.js';
import {isGameId} from '../domain/game-summary.js';
import {officialPlayers,rankLeaders} from '../../public/widgets/statistics.js';
import {pointRanks} from '../domain/player-rankings.js';
import {readOfficialStatistics} from './broadcast-league.js';
import {widgetContext} from './widgets.js';
import {performanceModules,performanceVersion,calculatePerformance} from '../domain/player-performance.js';
import {playerAccessMode} from '../security/player-access.js';
export class PlayerError extends Error{constructor(status,message){super(message);this.status=status;}}
export function playerSecret(org,env){return env[`HMS_${org.code}_PORTAL_ADMIN_SECRET`]||env[`HMS_${org.code}_TOOLS_ADMIN_SECRET`]||env[`HMS_${org.code}_WEBHOOK_SECRET`]||(org.code==='PHM'?env.HMS_WEBHOOK_SECRET:null);}

const officialRankKey=scope=>JSON.stringify({role:scope.role,seasonId:scope.seasonId,groupId:scope.groupId??null,phaseId:scope.phaseId??null});
export function rankingItems(players,role,contextTeamId=null){
 const items=[];
 if(role==='skater'){
  const grouped=new Map();for(const p of players){const old=grouped.get(p.id)??{id:p.id,points:0,goals:0,games:0};if(![p.points,p.goals,p.games].every(Number.isFinite))throw new Error('Incomplete ranking population');old.points+=p.points;old.goals+=p.goals;old.games+=p.games;grouped.set(p.id,old);}
  const population=[...grouped.values()].filter(p=>p.games>0),ranks=pointRanks(population);for(const p of population)items.push({playerId:p.id,metric:'points',value:p.points,rank:ranks.get(p.id),population:population.length,basis:'official-person-totals',contextTeamId});
  // Computed official-person count ranks: complete metric per person; ties share
  // competition rank (1,2,2,4). Points retain the accepted P then G tiebreak.
  for(const [metric,field] of [['appearances','games'],['goals','goals'],['assists','assists']]){
   const people=new Map();for(const p of players){const entry=people.get(p.id)??{id:p.id,value:0,known:true,games:0};entry.known=entry.known&&Number.isSafeInteger(p[field]);entry.value+=p[field]??0;entry.games+=p.games;people.set(p.id,entry);}
   const population=[...people.values()].filter(p=>p.known&&p.games>0).sort((a,b)=>b.value-a.value||a.id.localeCompare(b.id));let rank=0,previous=null;
   population.forEach((p,i)=>{if(p.value!==previous)rank=i+1;previous=p.value;items.push({playerId:p.id,metric,value:p.value,rank,population:population.length,basis:'official-person-totals',contextTeamId});});
  }
  const starsPopulation=players.filter(p=>p.games>0&&p.stars!==null).length;for(const p of rankLeaders(players,'stars',20000))items.push({playerId:p.id,teamId:p.teamId,team:p.team,teamLogoUrl:p.teamLogoUrl,metric:'stars',value:p.value,rank:p.rank,population:starsPopulation,basis:'official-player-team',contextTeamId});
 }else for(const metric of ['gaa','savePercentage']){const population=players.filter(p=>p.games>0&&Number.isFinite(p[metric==='gaa'?'gaa':'sv'])).length;for(const p of rankLeaders(players,metric,20000))items.push({playerId:p.id,teamId:p.teamId,team:p.team,teamLogoUrl:p.teamLogoUrl,metric,value:p.value,rank:p.rank,population,basis:'official-player-team',contextTeamId});}
 if(role==='goalie')for(const [metric,field] of [['saves','saves'],['wins','wins']]){
  const population=players.filter(p=>p.games>0&&Number.isSafeInteger(p[field])).sort((a,b)=>b[field]-a[field]||a.id.localeCompare(b.id)||a.teamId.localeCompare(b.teamId));let rank=0,previous=null;
  population.forEach((p,i)=>{if(p[field]!==previous)rank=i+1;previous=p[field];items.push({playerId:p.id,teamId:p.teamId,team:p.team,teamLogoUrl:p.teamLogoUrl,metric,value:p[field],rank,population:population.length,basis:'official-player-team',contextTeamId});});
 }
 return items;
}

const iso=v=>v instanceof Date?v.toISOString():v;
export function createPlayerIntelligence(options={}){
 const env=options.env??process.env,repository=options.playerRepository??playerRepository(options),achievements=achievementService(options);
 const orgConfig=org=>organizationConfig(org,env);
 async function resolve(org,input,preview=false){
  const config=orgConfig(org);if(!isGameId(input.playerId))throw new TypeError('Invalid player');
  for(const key of ['organisationId','organizationId'])if(input[key]&&input[key].toLowerCase()!==config.id.toLowerCase())throw new TypeError('Foreign organization');
  const playerId=input.playerId.toLowerCase(),state=await repository.state(config.id,playerId);
  if(!state||!preview&&!state.public)throw new PlayerError(404,'Player is not published.');
  if(Number(state.generation)!==Number(state.cached_generation))throw new PlayerError(503,'Profile is being refreshed.');
  if(!state.projection?.identity)throw new PlayerError(404,'No recorded player history.');
  const scope=playerScope({...input,role:input.role??(state.projection.buckets.some(b=>b.role==='skater')?'skater':'goalie')}),context={playerId,organisationId:config.id.toLowerCase(),generation:Number(state.generation),policyRevision:Number(state.policy_revision),portraitAllowed:state.portrait_allowed,aggregatedAt:iso(state.aggregated_at),dirty:state.projection.modelVersion!==playerModelVersion||Number(state.projection.sourceGeneration??0)!==Number(state.current_source_generation??0)};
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
  async catalog(org,input){const config=orgConfig(org),data=await repository.catalog(config.code);if(!data)return {schemaVersion:1,items:[],defaults:null};if(data.organizationId!==config.id.toLowerCase()||!Array.isArray(data.items)||data.items.length>300)throw new PlayerError(503,'Catalog unavailable');const items=data.items.filter(s=>(!input._siteSeasonIds||input._siteSeasonIds.includes(s.seasonId))&&['seasonId','competitionId'].every(k=>!input._widget?.scope[k]||s[k]===input._widget.scope[k]));return {...data,items};},
  async achievements(org,input,policy){return achievements.read(org,input,policy);},
  async prepareAchievements(org,{inventory=false,resume=false,playerIds=null}={}){const config=orgConfig(org);if(resume)await achievements.repository.resume(config.id);return inventory?achievements.repository.inventory(config.id):achievements.repository.drain(config.id,{orgCode:config.code,playerIds});},
  async profile(org,input,{preview=false,owner=false}={}){const resolved=await resolve(org,input,preview),data=resolved.profile;
   // Dedicated server-verified owner authorization permits existing canonical
   // sporting media in private only. Publication/portrait grants stay unchanged.
   if(owner&&preview&&playerAccessMode(env)==='owner'){
    const identity=resolved.state.projection.buckets.filter(b=>['role',...dimensions].every(k=>!resolved.scope[k]||b[k]===resolved.scope[k])).map(b=>b.identity).filter(Boolean).sort((a,b)=>a.observedOn.localeCompare(b.observedOn)).at(-1)??resolved.state.projection.identity;
    data.identity.portraitUrl=sportingImage((resolved.state.projection.metadata&&Object.hasOwn(resolved.state.projection.metadata,'portraitUrl')?resolved.state.projection.metadata.portraitUrl:identity?.portraitUrl));
   }
   if(input._widget?.achievements?.enabled){const prepared=await achievements.read(org,{...input,...data.scope},{preview});data.achievements={state:prepared.state,featured:prepared.featured,settings:input._widget.achievements,modelVersion:prepared.modelVersion};}if(input.modules&&!input._widget){const ids=String(input.modules).split(',');if(ids.length>14||new Set(ids).size!==ids.length||ids.some(id=>!['overview','rankings','breakdown','games',...performanceModules].includes(id)))throw new TypeError('Modules');data.modules=ids.map(id=>({id,state:'lazy'}));}return data;},
  async modules(org,input,{preview=false}={}){
   const {config,scope,profile,playerId}=await resolve(org,input,preview),ids=String(input.ids??'').split(',');
   if(!ids.length||ids.length>11||new Set(ids).size!==ids.length||ids.some(id=>![...performanceModules,'rankings'].includes(id)||input._widget&&!input._widget.modules.includes(id)))throw new TypeError('Modules');
   const window=Number(input.window??5),period=input.period??'seasons',automatic=input.minimumGames===undefined||input.minimumGames==='auto';let minimum=automatic?3:Number(input.minimumGames);const offset=Number(input.opponentOffset??0),limit=Number(input.opponentLimit??6);
   if(![5,10,20].includes(window)||!['seasons','monthly','cumulative','rolling'].includes(period)||!Number.isInteger(minimum)||minimum<1||minimum>20||!Number.isInteger(offset)||offset<0||offset>100||![6,12,20].includes(limit))throw new TypeError('Module parameters');
   let cache=await repository.modules(config.id,playerId,scopeKey(scope),profile.generation);if(!cache){if(profile.coverage.observed)throw new PlayerError(503,'Modules are being prepared.');cache=calculatePerformance([],scope);}
   const modules={};
   for(const id of ids){
    if(id==='rankings'){modules[id]=await this.rankings(org,input,{preview,_resolved:{config,scope,playerId}});continue;}
    if(id==='form')modules[id]={...cache.form,windows:undefined,window,...cache.form.windows[window]};
    else if(id==='development'){const metric=input.metric??cache.development.metrics[0];if(!cache.development.metrics.includes(metric)||period==='cumulative'&&!cache.development.countMetrics?.includes(metric))throw new TypeError('Development metric');modules[id]={metric,unit:metric==='gaa'?'goals-against-per-60-verified-minutes':metric==='savePercentage'?'percent-of-verified-attributed-shots':period==='rolling'?'per-recorded-game':'recorded-count-or-labelled-rate',metrics:cache.development.metrics,countMetrics:cache.development.countMetrics,accumulationStart:cache.development.accumulationStart,period,rollingWindow:5,basis:cache.development.basis,truncated:cache.development.truncated,series:cache.development[period].map(p=>({...p,ongoing:null,partial:true,metrics:undefined,value:p.metrics[metric]}))};}
    else if(id==='opponents'){
     const all=cache.opponents.items;if(automatic)minimum=[3,2,1].find(n=>all.filter(p=>p.qualifying>=n&&p.value!==null).length>=4)??1;
     const qualified=all.filter(p=>p.qualifying>=minimum&&p.value!==null).sort((a,b)=>b.value-a.value||a.opponentId.localeCompare(b.opponentId)),best=qualified.slice(0,Math.min(3,Math.ceil(qualified.length/2))),tough=qualified.slice().reverse().filter(p=>!best.some(b=>b.opponentId===p.opponentId)).slice(0,3),tied=p=>({...p,tied:qualified.filter(q=>q.value===p.value).length>1});
     modules[id]={...cache.opponents,items:all.slice(offset,offset+limit).map(tied),favourites:best.map(tied),toughest:tough.map(tied),automatic,smallSample:minimum<3,minimumGames:minimum,nextOffset:all.length>offset+limit?offset+limit:null,frequent:all.slice(0,3),teamResults:all.filter(p=>p.resultKnown>=minimum).sort((a,b)=>b.winPercentage-a.winPercentage||a.opponentId.localeCompare(b.opponentId)).slice(0,3)};
    }else modules[id]=cache[id];
   }
   const result={schemaVersion:2,modelVersion:performanceVersion,generation:profile.generation,policyRevision:profile.policyRevision,scope,coverage:cache.coverage,sourceGeneration:Number(cache.sourceGeneration??0),freshness:{stale:profile.freshness.stale||cache.ruleVersion!==performanceVersion},modules};if(Buffer.byteLength(JSON.stringify(result))>60000)throw new PlayerError(503,'Module payload bound');return result;
  },
  async encounters(org,input,policy){return this.games(org,input,policy);},
  async search(org,input,{preview=false,owner=false}={}){
   const config=orgConfig(org),q=String(input.q??'').trim(),directory=input.directory==='1'&&input._widget?.playerSelection.mode==='search';if((q.length<2&&!(directory&&q.length===0))||q.length>80)throw new TypeError('Enter at least two characters');
   const offset=Number(input.offset??0),limit=Number(input.limit??20);if(!Number.isInteger(offset)||offset<0||offset>1000||!Number.isInteger(limit)||limit<1||limit>50)throw new TypeError('Invalid page');
   const scope=playerScope(input);if(!input.role)delete scope.role;
   const rows=await repository.search(config.id,q,{offset,limit,manage:preview,scope});
   return {schemaVersion:1,items:rows.slice(0,limit).map(r=>({playerId:r.player_id,name:r.name,team:r.team,role:r.role,portraitUrl:(r.portrait_allowed||owner&&preview&&playerAccessMode(env)==='owner')?sportingImage(r.portrait_url):null,teamLogoUrl:sportingImage(r.team_logo_url),number:validCount(r.number),position:['F','D','G'].includes(r.position)?r.position:null,...(preview?{published:r.public,revision:Number(r.revision)}:{})})),nextOffset:rows.length>limit&&offset+limit<=1000?offset+limit:null,truncated:rows.length>limit&&offset+limit>1000};
  },
  async directoryContexts(org,input,{preview=false,owner=false}={}){
   if(input._widget?.playerSelection.mode!=='search')throw new TypeError('Directory context required');const config=orgConfig(org),offset=Number(input.offset??0),limit=Number(input.limit??100);if(!Number.isInteger(offset)||offset<0||offset>3000||!Number.isInteger(limit)||limit<1||limit>100)throw new TypeError('Directory bounds');const scope=playerScope(input);if(!input.role)delete scope.role;const rows=await repository.directoryContexts(config.id,scope,{offset,limit,seasonIds:input._siteSeasonIds??null,manage:owner&&preview&&playerAccessMode(env)==='owner'});return {schemaVersion:1,items:rows.slice(0,limit),nextOffset:rows.length>limit&&offset+limit<=3000?offset+limit:null,truncated:rows.length>limit&&offset+limit>3000};
  },
  async games(org,input,{preview=false}={}){
   const {config,state,scope,profile,playerId}=await resolve(org,input,preview),limit=Number(input.limit??20);
   if(!Number.isInteger(limit)||limit<1||limit>50)throw new TypeError('Invalid page');
   const venueId=input.venueId?.toLowerCase();if(venueId&&(!isGameId(venueId)||input._widget&&!input._widget.modules.includes('hockey-world')))throw new TypeError('Venue context');
   const opponentId=input.opponentId?.toLowerCase();if(opponentId&&!isGameId(opponentId)||input._widget&&opponentId&&!input._widget.modules.includes('opponents')||input._widget&&input.recordId&&!input._widget.modules.includes('records'))throw new TypeError('Encounter context');
   let recordMetric=null,recordValue=null;if(input.recordId){const keys={'max-goals':'goals','max-assists':'assists','max-points':'points','max-saves':'saves'};recordMetric=keys[input.recordId];if(!recordMetric)throw new TypeError('Record');const cache=await repository.modules(config.id,playerId,scopeKey(scope),profile.generation);recordValue=cache?.records.items.find(r=>r.id===input.recordId)?.value;if(recordValue===null||recordValue===undefined)throw new TypeError('Unavailable record');}
   const codec=cursorCodec(config,JSON.stringify([config.id,playerId,scopeKey(scope),profile.generation,Number(state.current_source_generation??0),profile.policyRevision,opponentId??null,input.recordId??null,venueId??null]));
   const rows=await repository.games(config.id,playerId,scope,{limit,last:input.cursor?codec.decode(input.cursor):null,opponentId,recordMetric,recordValue,venueId}),items=rows.slice(0,limit).map(r=>({...r,fact:recordedPlayerFact(r.fact,scope.role)}));
   return {schemaVersion:1,generation:profile.generation,sourceGeneration:Number(state.current_source_generation??0),items:items.map(r=>({gameId:r.game_id,date:r.played_on,team:r.fact.team,opponent:r.fact.opponent,opponentLogoUrl:sportingImage(r.fact.opponentLogoUrl),score:r.fact.score,result:r.fact.result,goals:r.fact.goals??null,assists:r.fact.assists??null,pim:r.fact.pim??null,points:r.fact.goals!=null&&r.fact.assists!=null?r.fact.goals+r.fact.assists:null,stars:verifiedGameStars(r.fact.evidence),saves:r.fact.saves??null,ga:r.fact.ga??null,reportUrl:r.fact.reportVerified===false?null:'/game-center/'+r.game_id})),nextCursor:rows.length>limit?codec.encode([items.at(-1).played_on,items.at(-1).started_at,items.at(-1).game_id]):null};
  },
  async rankings(org,input,{preview=false,_resolved=null}={}){
   const {config,scope,playerId}=_resolved??await resolve(org,input,preview);
   if(!scope.seasonId)return {schemaVersion:1,state:'unavailable',reason:'season-required',items:[]};
   let cached=await repository.rankings(config.id,officialRankKey(scope),scope.role,{playerId,teamId:scope.teamId});
   if(!cached)return {schemaVersion:1,state:'unavailable',reason:'prepared-rankings-required',items:[]};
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
     p.saves=saves;
     if(!(shots>0)||p.sv===null||Math.abs(p.sv-100*saves/shots)>.1)p.sv=null;
    }
   }
   const byTeam=new Map();for(const p of players){if(!byTeam.has(p.teamId))byTeam.set(p.teamId,[]);byTeam.get(p.teamId).push(p);}
   const items=[...rankingItems(players,scope.role),...[...byTeam].flatMap(([teamId,people])=>rankingItems(people,scope.role,teamId))];
   const metadata=new Map(),ambiguous=new Set();for(const p of players){if(!p.imageUrl&&!rows.some(r=>String(r.PlayerId).toLowerCase()===p.id&&Object.hasOwn(r,'PlayerLogo')&&(r.PlayerLogo===null||r.PlayerLogo==='')))continue;if(metadata.has(p.id)&&metadata.get(p.id).portraitUrl!==p.imageUrl)ambiguous.add(p.id);metadata.set(p.id,{playerId:p.id,portraitUrl:p.imageUrl,source:'hms-official-table'});}if(repository.saveMetadata)await repository.saveMetadata(context.organization.id,[...metadata.values()].filter(p=>!ambiguous.has(p.playerId)));
   const refreshed=await repository.saveRankings(context.organization.id,officialRankKey(scope),scope.role,{minGames:1,ruleVersion:'player-metric-rankings-v2',items,verifiedScope:context.scope,verifiedTeamIds:[...allowed]},generation);return {refreshed,population:players.length};
  }
 };
}
