import {recordedPlayerFact,recordedSourceVersion} from './player-recorded-fact.js';
import {sourcePlayerEvidence,sourceLineupGoalieRole} from './player-source-evidence.js';
import {isGameId} from './game-summary.js';
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase();
const count=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
function minutes(v){
 if(typeof v==='number')return count(v);
 if(typeof v!=='string'||!v.trim())return null;
 if(/^\d+(?:\.\d+)?$/.test(v))return Number(v);
 const match=/^(?:(\d+):)?(\d{1,2}):([0-5]\d)$/.exec(v);
 return match&&Number(match[2])<60?Math.round((Number(match[1]??0)*60+Number(match[2])+Number(match[3])/60)*1e6)/1e6:null;
}
// Owner-selected reporting convention: lineup = appearance; individual values
// take priority, otherwise the team totals apply to every listed goalie.
// This only maps a single existing owned contribution; it never creates games.
export function recordedPlayerSourceFact(game,raw,row){
 const roster=(raw?.Lineups??[]).filter(p=>!p.isDeleted).map(p=>({id:p.playerId??p.Player?.playerId,teamId:p.teamId,isGoalie:sourceLineupGoalieRole(p)}));
 const prepared=sourcePlayerEvidence(game,raw,roster),p=roster.find(p=>same(p.id,row.player_id)&&same(p.teamId,row.team_id));
 if(!p||p.isGoalie!==null&&p.isGoalie!==(row.role==='goalie'))throw new TypeError('Source player role/team mismatch');
 let fact={...row.fact};delete fact.recordedSourceRevision;const e={...fact.evidence,source:'verified-source',...prepared.evidence[row.player_id.toLowerCase()]};
 if(!Array.isArray(raw.GameEvents)||raw.GameEvents.length>10000)throw new TypeError('Source event bound');
 const events=raw.GameEvents.filter(e=>!e.isDeleted);
 const penalties=events.filter(e=>e.entity==='GameEventPenalty'&&same(e.penalizedPlayerId??e.PenalizedPlayer?.playerId,row.player_id));
 const pim=penalties.map(e=>minutes(e.duration));
 fact.pim=pim.every(v=>v!==null)?pim.reduce((a,b)=>a+b,0):null;e.pimVerified=fact.pim!==null;
 if(row.role==='goalie'){
  const home=same(row.team_id,game.homeTeamId),teamSaves=count(home?raw.HomeTeamSaves:raw.AwayTeamSaves),teamGA=count(home?raw.AwayTeamGoals:raw.HomeTeamGoals);
  const saves=events.filter(e=>e.entity==='GameEventSave'&&same(e.savedByTeamId??e.SavedByTeam?.teamId,row.team_id));
  const goals=events.filter(e=>e.entity==='GameEventGoal'&&same(e.scoredByTeamId??e.ScoredByTeam?.teamId,home?game.awayTeamId:game.homeTeamId));
  const keeperId=e=>e.savedByPlayerId??e.SavedByPlayer?.playerId;
  const allowedId=e=>e.allowedByPlayerId??e.AllowedByPlayer?.playerId;
  const ownedKeeper=id=>isGameId(id)&&roster.some(p=>same(p.id,id)&&same(p.teamId,row.team_id)&&p.isGoalie!==false);
  fact=recordedPlayerFact({...fact,recordedContext:{teamGA,teamSaves,savesKnown:teamSaves===null||teamSaves===saves.length,goalsKnown:true,ownSaves:saves.filter(e=>same(keeperId(e),row.player_id)).length,ownGA:goals.filter(e=>same(allowedId(e),row.player_id)).length,saveEvents:saves.length,namedSaves:saves.filter(e=>ownedKeeper(keeperId(e))).length,goalEvents:goals.length,namedGA:goals.filter(e=>ownedKeeper(allowedId(e))).length}},row.role);

 }
 if(row.role==='skater'){
  const goals=events.filter(e=>e.entity==='GameEventGoal'),teamId=e=>e.scoredByTeamId??e.ScoredByTeam?.teamId;
  if(goals.filter(e=>same(teamId(e),game.homeTeamId)).length===game.homeScore&&goals.filter(e=>same(teamId(e),game.awayTeamId)).length===game.awayScore&&goals.every(e=>[game.homeTeamId,game.awayTeamId].some(t=>same(t,teamId(e))))){
   fact.goals=goals.filter(e=>same(teamId(e),row.team_id)&&same(e.scoredByPlayerId??e.ScoredByPlayer?.playerId,row.player_id)).length;
   fact.assists=goals.filter(e=>same(teamId(e),row.team_id)&&[e.assistedBy1PlayerId??e.AssistedBy1Player?.playerId,e.assistedBy2PlayerId??e.AssistedBy2Player?.playerId].some(id=>same(id,row.player_id))).length;
  }
 }
 fact.result=game.homeScore===game.awayScore?'DRAW':same(row.team_id,game.homeTeamId)?game.homeScore>game.awayScore?'WIN':'LOSS':game.awayScore>game.homeScore?'WIN':'LOSS';
 fact.evidence=e;fact.recordedSourceRevision=recordedSourceVersion;return fact;
}

// Reuse already fetched, identity-bound metadata during ordinary ingestion.
export function attachRecordedGameFacts(game,raw){
 if(!raw)return game;
 const players={};for(const p of game.eventSnapshot.roster??[]){
  const role=p.isGoalie?'goalie':'skater',s=(role==='goalie'?game.goalieStats:game.playerStats)?.find(s=>same(s.playerId,p.id));
  try{players[p.id.toLowerCase()+'|'+role]=recordedPlayerSourceFact(game,raw,{player_id:p.id.toLowerCase(),team_id:p.teamId.toLowerCase(),role,fact:role==='goalie'?{saves:s?.saves??null,ga:s?.goalsAgainst??null,pim:null}:{goals:s?.goals??null,assists:s?.assists??null,pim:s?.pim??null}});}catch{/* Optional source failure cannot erase recorded metrics. */}
 }
 if(!Object.keys(players).length)return game;game.eventSnapshot.recordedPlayerFacts=players;if((raw.Lineups??[]).filter(p=>!p.isDeleted).every(p=>(game.eventSnapshot.roster??[]).some(r=>same(r.id,p.playerId??p.Player?.playerId)&&same(r.teamId,p.teamId))))game.eventSnapshot.recordedLineupRevision=recordedSourceVersion;
 game.eventSnapshot.recordedTeamTotals={homeSaves:count(raw.HomeTeamSaves),awaySaves:count(raw.AwayTeamSaves)};
 return game;
}
