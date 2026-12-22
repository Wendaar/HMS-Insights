import {isGameId} from './game-summary.js';
import {sportingImage} from '../../public/game-report-media.js';
export const playerEvidenceRevision='hms-player-evidence-v3';
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase();
// HMS publishes null isGoalie on known skater positions (O / Ú), not false.
export function sourceLineupGoalieRole(p){const position=p.ListPosition,short=position?.short,role=short==='G'?true:['O','D','Ú','U','F'].includes(short)?false:null,explicit=position?.isGoalie;return typeof explicit==='boolean'?role!==null&&role!==explicit?null:explicit:role;}
export const verifiedGameStars=e=>['verified-source','synthetic-acceptance'].includes(e?.source)&&e.starsVerified===true&&Number.isSafeInteger(e.stars)&&e.stars>=0&&e.stars<=1?e.stars:null;
// The public response may omit gameId. Bind all sporting identity fields instead.
export function sourcePlayerEvidence(game,raw,roster){
 const match=raw&&(!raw.gameId||same(raw.gameId,game.gameId))&&raw.status==='FINISHED'&&raw.startDate===game.playedOn&&same(raw.HomeTeam?.teamId,game.homeTeamId)&&same(raw.AwayTeam?.teamId,game.awayTeamId)&&raw.HomeTeamGoals===game.homeScore&&raw.AwayTeamGoals===game.awayScore;
 if(!match||!Array.isArray(raw.Lineups)||raw.Lineups.length>100)throw new TypeError('Source game identity mismatch');
 const players=new Map();for(const p of raw.Lineups.filter(p=>!p.isDeleted)){const id=p.playerId??p.Player?.playerId,team=p.teamId;if(!isGameId(id)||!isGameId(team)||!roster.some(r=>same(r.id,id)&&same(r.teamId,team)))continue;const key=id.toLowerCase();if(players.has(key)&&!same(players.get(key).teamId,team))throw new TypeError('Ambiguous source player');players.set(key,{playerId:key,teamId:team.toLowerCase(),portraitUrl:sportingImage(p.Player?.avatarUrl)??sportingImage(p.Player?.logoUrl)});}
 const evidence={};let starsKnown=Array.isArray(raw.GameStars)&&raw.GameStars.length<=10;
 if(starsKnown){for(const id of players.keys())evidence[id]={starsVerified:true,stars:0};const awarded=new Set();for(const s of raw.GameStars.filter(s=>!s.isDeleted)){const id=s.playerId??s.Player?.playerId,team=s.teamId;if(!isGameId(id)||!players.has(id.toLowerCase())||!same(players.get(id.toLowerCase()).teamId,team)||awarded.has(id.toLowerCase())){starsKnown=false;break;}awarded.add(id.toLowerCase());evidence[id.toLowerCase()]={starsVerified:true,stars:1};}}
 const sourceLineups=raw.Lineups.filter(p=>!p.isDeleted),goalies=sourceLineups.filter(p=>sourceLineupGoalieRole(p)===true).map(p=>({id:p.playerId??p.Player?.playerId,teamId:p.teamId,isGoalie:true,name:[p.Player?.firstName,p.Player?.lastName].filter(v=>typeof v==='string').join(' ').trim().slice(0,200)})).filter(p=>isGameId(p.id)&&[game.homeTeamId,game.awayTeamId].some(t=>same(t,p.teamId))).map(p=>({...p,id:p.id.toLowerCase(),teamId:p.teamId.toLowerCase()}));
 const goalieRosterVerified=sourceLineups.length>0&&sourceLineups.every(p=>isGameId(p.playerId??p.Player?.playerId)&&[game.homeTeamId,game.awayTeamId].some(t=>same(t,p.teamId)))&&new Set(sourceLineups.map(p=>(p.playerId??p.Player?.playerId).toLowerCase())).size===sourceLineups.length&&roster.filter(p=>p.isGoalie===true).every(p=>goalies.some(g=>same(g.id,p.id)&&same(g.teamId,p.teamId)));
 return {revision:playerEvidenceRevision,players:[...players.values()],evidence:starsKnown?evidence:{},starsKnown,goalies,goalieRosterVerified};
}
