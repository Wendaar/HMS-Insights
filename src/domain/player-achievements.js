import {verifiedGameStars} from './player-source-evidence.js';
import {achievementCatalog,achievementVersion} from '../../public/players/achievement-catalog.js';
import {calculatePerformance} from './player-performance.js';
import {reviewedVenue} from './venue-registry.js';
import {scopeKey,playerScope,dimensions,matchesScope} from './player-intelligence.js';
import {isGameId} from './game-summary.js';
import {detectPriklepy} from './rules.js';
import {detectSeasonPriklepy} from './season-rules.js';
export {achievementVersion};
const lower=x=>String(x??'').toLowerCase(),known=x=>Number.isFinite(x)&&x>=0,date=x=>String(x instanceof Date?x.toISOString():x).slice(0,10);
export function achievementScopes(rows){
 const scopes=new Map();
 // Only useful owned scopes, never the dimension Cartesian product. Unsupported
 // intersections return pending on reads, not synchronous computation.
 for(const r of rows)for(const dims of [[],['competitionId'],['seasonId'],['seasonId','competitionId'],['teamId'],['competitionId','teamId'],['seasonId','teamId'],['seasonId','competitionId','teamId'],['seasonId','groupId'],['seasonId','competitionId','groupId'],['seasonId','groupId','phaseId'],['seasonId','competitionId','groupId','phaseId']]){
  const s={role:r.role,range:dims.includes('seasonId')?'season':'career'};for(const k of dims)if(r[k.replace(/[A-Z]/g,c=>'_'+c.toLowerCase())])s[k]=r[k.replace(/[A-Z]/g,c=>'_'+c.toLowerCase())];
  const key=scopeKey(s);if(!scopes.has(key))scopes.set(key,{key,scope:playerScope(s)});
 }
 if(scopes.size>256)throw new RangeError('Achievement scope bound');return [...scopes.values()];
}
const bucket=r=>({...Object.fromEntries(dimensions.map(k=>[k,r[k.replace(/[A-Z]/g,c=>'_'+c.toLowerCase())]])),role:r.role});
function occurrence(r,id,value,source='computed-game'){
 return {key:r.role+'|'+id+'|'+r.game_id,id,role:r.role,gameId:r.game_id,date:date(r.played_on),...bucket(r),team:String(r.fact.team??'').slice(0,160),opponent:String(r.fact.opponent??'').slice(0,160),value,source,sourceVersion:'hms-insights-rules/canonical-v1',reportUrl:r.fact.reportVerified===true?'/game-center/'+r.game_id:null};
}
export function achievementOccurrences(rows){
 const out=new Map(),first=new Set();
 for(const r of [...rows].sort((a,b)=>date(a.played_on).localeCompare(date(b.played_on))||a.game_id.localeCompare(b.game_id))){
  const f=r.fact,e=f.evidence??{},proof=['verified-source','synthetic-acceptance'].includes(e.source),goalie=r.role==='goalie',appearance=!goalie||proof&&e.appearanceVerified===true;
  const add=(id,v,source)=>{const o=occurrence(r,id,v,source);out.set(o.key,o);};
  if(appearance&&!first.has(r.role)){add('FIRST_RECORDED_APPEARANCE',1);first.add(r.role);}
  if(!goalie&&known(f.goals)&&f.goals>0&&!first.has('goal')){add('FIRST_RECORDED_GOAL',1);first.add('goal');}
  // Use actual shared Insight rules. Team-only events are explicitly discarded.
  const goals=Array.isArray(r.event_snapshot?.events)&&r.event_snapshot.collections?.goals===true?r.event_snapshot.events.filter(x=>x.type==='goal'&&lower(x.player?.id)===r.player_id&&lower(x.teamId)===r.team_id).map(x=>({playerId:r.player_id,teamId:r.team_id,elapsedSeconds:r.event_snapshot.clockBasis==='game-elapsed'&&Number.isFinite(x.clockSeconds)?x.clockSeconds:null,gameTime:x.clock??null,playerName:f.name})):[];
  const g={gameId:r.game_id,organizationId:r.organization_id,competitionId:r.competition_id,seasonId:r.season_id,groupId:r.group_id,scoreWasOverridden:r.score_was_overridden===true,goals,teamStats:[{teamId:r.team_id,goals:0,goalsAgainst:0},{teamId:null,goals:0,goalsAgainst:0}],playerStats:!goalie&&known(f.goals)&&known(f.assists)?[{playerId:r.player_id,teamId:r.team_id,goals:f.goals,assists:f.assists,points:f.goals+f.assists}]:[],goalieStats:goalie&&appearance&&proof&&e.shotsVerified===true&&known(f.saves)?[{playerId:r.player_id,teamId:r.team_id,saves:f.saves}]:[]};
  for(const x of detectPriklepy(g))if(x.playerId===r.player_id&&['HATTRICK','MULTIPOINT_GAME','EARLY_GOAL','BIG_SAVES'].includes(x.type))add(x.type,x.facts,'computed-insight');
  if(verifiedGameStars(e)>0)add('GAME_STAR',e.stars,'official-game-star');
  if(goalie&&appearance&&proof&&e.shutoutVerified===true&&f.ga===0)add('SHUTOUT',1);
 }
 const seasons=new Map();for(const r of rows.filter(r=>r.role==='skater')){const key=r.season_id+'|'+r.competition_id;if(!seasons.has(key))seasons.set(key,[]);seasons.get(key).push(r);}
 for(const a of seasons.values()){
  const byGame=new Map(a.map(r=>[r.game_id,r])),playerRows=a.map(r=>({organizationId:r.organization_id,competitionId:r.competition_id,seasonId:r.season_id,groupId:r.group_id,gameId:r.game_id,startedAt:r.started_at,playerId:r.player_id,teamId:r.team_id,playerName:r.fact.name,goals:known(r.fact.goals)?r.fact.goals:0,assists:known(r.fact.assists)?r.fact.assists:0}));
  for(const item of detectSeasonPriklepy({playerRows,teamRows:[]})){const r=byGame.get(item.gameId);if(!r||!item.playerId||!['SEASON_GOAL_MILESTONE','SEASON_POINT_MILESTONE','PLAYER_GOAL_STREAK'].includes(item.type))continue;const o={...occurrence(r,item.type,item.facts,'computed-insight'),sourceVersion:'hms-season-rules/canonical-v1; recorded lower bound'};out.set(o.key,o);}
 }
 if(out.size>80000)throw new RangeError('Achievement evidence bound');return [...out.values()];
}
function family(def,value,{current=null,basis='recorded-history',knownGames=0,totalGames=0}={}){
 const attained=value===null?null:def.levels.filter(n=>n<=value).at(-1)??null,next=value===null?null:def.levels.find(n=>n>value)??null;
 return {id:def.id,category:def.category,source:'computed',value,attained,next,state:value===null?'unverified':attained?'earned':'in-progress',current,basis,knownGames,excluded:totalGames-knownGames,date:null};
}
export function prepareAchievements(rows,{sources=[],sourceStates={awards:'unavailable',allstars:'prepared'}}={}){
 if(rows.length>20000)throw new RangeError('Achievement history bound');const occurrences=achievementOccurrences(rows),projections=[];
 for(const {key,scope}of achievementScopes(rows)){
  const selected=rows.filter(r=>matchesScope(bucket(r),scope)),goalie=scope.role==='goalie';
  const eligible=goalie?selected.map(r=>{const e=r.fact.evidence??{},proof=['verified-source','synthetic-acceptance'].includes(e.source),appearance=proof&&e.appearanceVerified===true;return {...r,fact:{...r.fact,saves:appearance&&e.shotsVerified===true?r.fact.saves:null,pim:appearance?r.fact.pim:null}};}):selected;
  const perf=calculatePerformance(eligible,scope);
  const families=achievementCatalog.filter(d=>d.levels&&d.roles.includes(scope.role)).map(d=>{
   const m=perf.milestones.items.find(m=>m.metric===d.id);let value=m?.value??null,current=null,basis=m?.basis??'recorded-history',knownGames=m?.known??0;
   if(['clean','point-streak','win-streak'].includes(d.id)){const s=d.id==='clean'?perf['fair-play'].streak:perf.form.streaks[d.id==='point-streak'?'points':'wins'];value=perf.records.items.find(x=>x.id===(d.id==='clean'?'clean-streak':d.id))?.value??null;current=value===null?null:s.current;knownGames=value===null?0:selected.length;basis=d.id==='win-streak'?'observed-team-results':'best-recorded-streak';}
   if(d.id==='arenas'){
    // Explicit verified physical site IDs. A stable venue UUID alone is not proof
    // that two ice sheets represent different arenas, or that a walkover is real.
    const physicalSite=r=>{if(goalie&&r.fact.evidence?.appearanceVerified!==true)return null;const verified=reviewedVenue(r.organization_id,r.venue_id);if(verified)return verified.siteId;const legacy=r.event_snapshot?.verifiedVenue;return legacy?.verified===true&&legacy.administrative!==true&&isGameId(legacy.siteId)?legacy.siteId:null;};
    const verified=selected.map(physicalSite).filter(Boolean);value=new Set(verified).size||null;knownGames=verified.length;basis='verified-physical-site';
   }
   if(['ppg','shg'].includes(d.id)){const st=perf['special-teams'];value=st.available&&st.coverage.missingSourceEvents===0&&st.coverage.excessSourceEvents===0?st.counts[d.id==='ppg'?'PP':'SH']:null;knownGames=st.coverage.knownCollections;basis='verified-canonical-goal-events';}
   return {...family(d,value,{current,basis,knownGames,totalGames:selected.length}),evidence:selected.slice(-3).map(r=>({gameId:r.game_id,date:date(r.played_on),reportUrl:r.fact.reportVerified===true?'/game-center/'+r.game_id:null})),evidenceNote:'bounded sample; aggregate basis, not complete attainment chronology'};
  });
  const events=occurrences.filter(o=>matchesScope(o,scope));
  const games=achievementCatalog.filter(d=>d.category==='games'&&d.roles.includes(scope.role)).map(d=>{const a=events.filter(o=>o.id===d.id);return {id:d.id,category:'games',source:d.id==='GAME_STAR'?'official-game-star':'computed-insight',value:d.id==='GAME_STAR'&&!selected.some(r=>verifiedGameStars(r.fact.evidence)!==null)?null:a.length,attained:a.length?1:null,state:a.length?'earned':d.id==='GAME_STAR'&&selected.some(r=>verifiedGameStars(r.fact.evidence)!==null)?'in-progress':'unverified',date:a[0]?.date??null,basis:'recorded-history; absence is not first-ever proof'};});
  const scoped=sources.filter(s=>s.role===scope.role&&dimensions.every(k=>!scope[k]||s[k]===scope[k])).map(s=>({...s,attained:1,state:'earned'}));
  const all=[...scoped,...families.filter(f=>f.attained),...games.filter(f=>f.attained)],featured=all.sort((a,b)=>(a.category==='awards'?0:a.category==='clubs'?1:a.category==='allstars'?2:3)-(b.category==='awards'?0:b.category==='clubs'?1:b.category==='allstars'?2:3)||a.id.localeCompare(b.id)).slice(0,4).map(({id,category,attained,source,name,mediaUrl})=>({id,category,attained,source,name,mediaUrl}));
  const next=families.filter(f=>f.next&&f.value!==null).sort((a,b)=>(b.current??b.value)/b.next-(a.current??a.value)/a.next).map(f=>f.id);
  const projection={schemaVersion:1,modelVersion:achievementVersion,scope,coverage:perf.coverage,sourceStates,featured,families:[...families,...games,...scoped],next,counts:{clubs:families.filter(f=>f.category==='clubs'&&f.attained).length,awards:sourceStates.awards==='unavailable'?null:scoped.filter(s=>s.category==='awards').length,allstars:sourceStates.allstars==='unavailable'?null:scoped.filter(s=>s.category==='allstars').length,games:games.filter(f=>f.attained).length,special:families.filter(f=>f.category==='special'&&f.attained).length,next:next.length}};
  if(Buffer.byteLength(JSON.stringify(projection))>45000)throw new RangeError('Achievement summary bound');projections.push({key,projection});
 }
 return {projections,occurrences};
}
