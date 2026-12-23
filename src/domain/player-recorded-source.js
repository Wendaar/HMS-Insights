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
 const fact={...row.fact},e={...fact.evidence,source:'verified-source',...prepared.evidence[row.player_id.toLowerCase()]};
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
  const ownEvents=saves.some(e=>same(keeperId(e),row.player_id))||goals.some(e=>same(allowedId(e),row.player_id));
  const individualSaves=ownEvents&&saves.length>0&&(teamSaves===null||teamSaves===saves.length)&&saves.every(e=>ownedKeeper(keeperId(e)));
  const individualGA=ownEvents&&teamGA!==null&&goals.length===teamGA&&goals.every(e=>ownedKeeper(allowedId(e)));
  fact.saves=individualSaves?saves.filter(e=>same(keeperId(e),row.player_id)).length:teamSaves??count(fact.saves);
  fact.ga=individualGA?goals.filter(e=>same(allowedId(e),row.player_id)).length:teamGA;
  fact.goalieStatisticsBasis={saves:individualSaves?'individual-events':'team-lineup-fallback',ga:individualGA?'individual-events':'team-lineup-fallback'};
 }
 fact.evidence=e;fact.recordedSourceRevision='hms-recorded-player-v1';return fact;
}
