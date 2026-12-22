import {isGameId} from '../domain/game-summary.js';
import {sportingImage} from '../../public/game-report-media.js';
import {publicGoalDetails} from '../domain/goal-details.js';
import {canonicalGoalieEvidence} from '../domain/player-goalie-evidence.js';

export const publicPilotVersion='public-report-pilot.1';
const uuid=v=>{if(!isGameId(v))throw new TypeError('Invalid sporting identity');return v.toLowerCase();};
const count=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
const label=v=>typeof v==='string'?v.trim().slice(0,200):'';
// Preparation only. Ownership comes from a published PHM season and its complete
// directory/fixture index, never a player name or an untrusted source org field.
// Does not retain portraits, registration payloads, editorial/recognition records.
export function publicReportAnalysis(report,{organizationId,season,fixture,teamIds,stars=null}){
 const gameId=uuid(report.gameId),seasonId=uuid(season.seasonId),competitionId=uuid(season.competitionId);
 if(gameId!==uuid(fixture.id)||uuid(report.seasonId)!==seasonId||uuid(report.competitionId)!==competitionId||report.status!=='FINISHED'||fixture.status!=='FINISHED')throw new TypeError('Report ownership/state mismatch');
 const home=uuid(report.home.id),away=uuid(report.away.id);
 if(home===away||home!==uuid(fixture.home.id)||away!==uuid(fixture.away.id)||![home,away].every(id=>teamIds.includes(id))||report.playedOn!==fixture.date||report.home.score!==fixture.home.score||report.away.score!==fixture.away.score)throw new TypeError('Report fixture mismatch');
 if(!Array.isArray(report.players)||!Array.isArray(report.goalies)||report.players.length+report.goalies.length>100)throw new TypeError('Invalid report population');
 const timeline=report.timeline,goals=timeline?.collections?.goals===true&&timeline.coverage==='matches-result'&&report.provenance?.scoreWasOverridden===false;
 const penalties=timeline?.collections?.penalties===true,saves=timeline?.collections?.saves===true;
 const roster=[],seen=new Set(),playerStats=[],goalieStats=[];
 const sideOf=id=>{const teamId=uuid(id);if(![home,away].includes(teamId))throw new TypeError('Foreign report team');return teamId;};
 for(const [role,rows]of [['skater',report.players],['goalie',report.goalies]])for(const p of rows){
  const playerId=uuid(p.id),teamId=sideOf(p.teamId),key=role+'|'+playerId;
  if(seen.has(key))throw new TypeError('Duplicate report contribution');seen.add(key);
  const playerName=label(p.name);if(!playerName)throw new TypeError('Missing sporting name');
  roster.push({id:playerId,teamId,name:playerName,isGoalie:role==='goalie'});
  if(role==='skater'){
   // Numeric legacy storage needs zeros; collection flags govern knownness.
   if(goals&&(count(p.goals)===null||count(p.assists)===null)||penalties&&count(p.penaltyMinutes)===null)throw new TypeError('Incomplete report metrics');
   playerStats.push({playerId,teamId,playerName,goals:count(p.goals)??0,assists:count(p.assists)??0,pim:count(p.penaltyMinutes)??0,playerImageUrl:null,playerImageTemplateUrl:null});
  }else if(p.statisticsBasis==='recorded-events'&&count(p.saves)!==null&&count(p.goalsAgainst)!==null)goalieStats.push({playerId,teamId,playerName,saves:p.saves,goalsAgainst:p.goalsAgainst,playerImageUrl:null});
 }
 const playerEvidence={};
 if(stars!==null){
  if(!Array.isArray(stars)||stars.length>10)throw new TypeError('Invalid public Stars');
  for(const p of roster)playerEvidence[p.id]={starsVerified:true,stars:0};
  const awarded=new Set();for(const star of stars){const id=uuid(star.playerId),team=uuid(star.teamId);if(awarded.has(id)||!roster.some(p=>p.id===id&&p.teamId===team))throw new TypeError('Unowned/duplicate Star');awarded.add(id);playerEvidence[id]={starsVerified:true,stars:1};}
 }
 const events=Array.isArray(timeline?.events)?timeline.events.filter(e=>['goal','penalty','save'].includes(e.type)).map(e=>({id:label(e.id),type:e.type,teamId:sideOf(e.teamId),player:{id:isGameId(e.player?.id)?e.player.id.toLowerCase():null},assists:Array.isArray(e.assists)?e.assists.filter(p=>isGameId(p.id)).map(p=>({id:p.id.toLowerCase()})):[],allowedBy:{id:isGameId(e.allowedBy?.id)?e.allowedBy.id.toLowerCase():null},penaltyMinutes:count(e.penaltyMinutes),period:e.period,clock:e.clock,clockSeconds:e.clockSeconds})):[];
 const clock=/^\d{2}:\d{2}(?::\d{2})?$/.test(report.startTime??'')?report.startTime:'00:00';
 const game={gameId,organizationId:uuid(organizationId),competitionId,competitionName:label(report.competition),seasonId,seasonName:label(report.season),groupId:uuid(report.groupId),groupName:label(report.group),phaseId:uuid(report.phaseId),phaseName:label(report.phase),status:'FINISHED',playedOn:fixture.date,startedAt:fixture.date+'T'+clock+(clock.length===5?':00':'')+'Z',homeTeamId:home,awayTeamId:away,homeScore:count(report.home.score),awayScore:count(report.away.score),scoreWasOverridden:report.provenance?.scoreWasOverridden===true,players:roster.map(p=>({playerId:p.id})),playerStats,goalieStats,
  eventSnapshot:{version:1,clockBasis:null,collections:{goals,penalties,saves},roster,events,playerEvidenceSource:'verified-source',playerEvidence,pilotProvenance:{adapter:publicPilotVersion,source:'public-game-report',reportId:gameId,sourceUpdatedAt:label(report.provenance?.updatedAt),goalieEligibility:'unverified',portraits:'withheld',starsSource:stars===null?null:'anonymous-public-game-Stars'}},
  teamStats:[['HOME',report.home,report.away],['AWAY',report.away,report.home]].map(([side,t,op])=>({teamId:uuid(t.id),teamName:label(t.name),side,goals:t.score,goalsAgainst:op.score,scoreDifference:t.score-op.score,lineupSize:count(t.lineupSize)??0,result:t.score>op.score?'WIN':t.score<op.score?'LOSS':'DRAW',logoUrl:sportingImage(t.logoUrl),logoTemplateUrl:null,primaryColor:/^#[\da-f]{6}$/i.test(t.color??'')?t.color:null,secondaryColor:null}))};
 // Preserve categorical goal data already verified by the shared Game Report.
 const reportEvents=Array.isArray(timeline?.events)?timeline.events.filter(e=>['goal','penalty','save'].includes(e.type)):[];
 for(const [index,event]of game.eventSnapshot.events.entries())if(event.type==='goal')event.details=publicGoalDetails(reportEvents[index]?.details);
 game.eventSnapshot.scoreWasOverridden=game.scoreWasOverridden;
 const goalieEvidence=canonicalGoalieEvidence(game,game.eventSnapshot,roster);
 for(const [id,proof]of Object.entries(goalieEvidence))playerEvidence[id]={...playerEvidence[id],...proof};
 return {game,priklepy:[]};
}
