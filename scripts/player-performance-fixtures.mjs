// Isolated synthetic canonical sporting data. Never imported by production runtime.
import {assertAcceptanceDatabase} from './acceptance/preview-environment.js';
import {playerRepository} from '../src/infrastructure/player-intelligence-repository.js';
export const performanceId=n=>`bbbb${n.toString(16).padStart(4,'0')}-2222-4222-8222-222222222222`;
export const performanceScenarios=[
 {key:'veteran',n:1,name:'DEMO · Jan Novák',games:97,scenario:'97 recorded games · near milestones · multiple teams/seasons'},
 {key:'rookie',n:2,name:'DEMO · Adam Rookie',games:2,scenario:'Rookie · two games · true zeros'},
 {key:'goalie',n:3,name:'DEMO · Martin Keeper',games:28,goalie:true,scenario:'Goalie · explicitly verified synthetic appearances/shots/TOI'},
 {key:'sparse',n:4,name:'DEMO · Alex Sparse',games:12,scenario:'Unknown scoring, penalty and result coverage'},
 {key:'clean',n:5,name:'DEMO · Filip Čistý',games:32,scenario:'Known clean-game streak'},
 {key:'penalties',n:6,name:'DEMO · Petr Trestné Minuty',games:20,scenario:'Known penalty minutes · neutral labels'},
 {key:'goalie-unknown',n:7,name:'DEMO · Brankář Bez Podkladů',games:12,goalie:true,scenario:'Goalie lineup observations · no verified appearances/shots'},
 {key:'insufficient',n:8,name:'DEMO · Malý Vzorek',games:2,scenario:'Only two encounters · insufficient opponent sample'},
 {key:'threshold',n:9,name:'DEMO · Přesný Milník',games:20,scenario:'Exact threshold rollover · 20 goals'},
 {key:'beyond',n:10,name:'DEMO · Další Hranice',games:4,scenario:'Metric beyond largest configured ladder'},
 {key:'ties',n:11,name:'DEMO · Shodné Rekordy',games:12,scenario:'Tied records · bounded source pagination'},
 {key:'private',n:12,name:'DEMO · Publikace a Revokace',games:3,private:true,scenario:'Initially private · authorized publication and revocation'},
];
export function performanceFixtureGames(p,orgId){
 const clubs=['BER','LEV','ICE','GOL','LIO'];return Array.from({length:p.games},(_,i)=>{
  const season=p.key==='veteran'?Math.floor(i/20):p.key==='goalie'?Math.floor(i/14):0,year=p.key==='veteran'?2022+season:p.key==='goalie'?2025+season:2026,date=new Date(Date.UTC(year,8+Math.floor(i%20/5),(i%5)*5+1)).toISOString().slice(0,10),team=performanceId(season<2?20:22),opp=p.key==='insufficient'?0:(i*3+Math.floor(i/5))%5;
  let goals=p.key==='rookie'?i:((i*7+3)%13<6?1:0)+((i*7)%29===0?1:0),assists=(i*3+season)%4===0?2:(i+season)%3===0?1:0;
  if(p.key==='threshold')goals=1;if(p.key==='beyond')goals=1000;if(p.key==='ties')goals=2;
  let result=i%5!==1&&i%7!==3?'WIN':i%7===3?'DRAW':'LOSS';const ga=(i*3)%6,saves=20+(i*7)%19,penaltyKnown=!(p.key==='sparse'&&i%3===0),scoringKnown=!(p.key==='sparse'&&i%4===0),pim=p.key==='clean'?0:p.key==='penalties'?4:i%11===1||i%13===5?2:0;
  return {gameId:performanceId(1000+p.n*200+i),orgId,playerId:performanceId(p.n),name:p.name,teamId:team,team:season<2?'DEMO HERO A':'DEMO HERO B',opponentId:performanceId(300+opp),opponent:'DEMO Team '+clubs[opp],seasonId:performanceId(100+season+(year-2022)*10),season:`${year}/${String(year+1).slice(2)}`,competitionId:performanceId(50),groupId:performanceId(60),phaseId:performanceId(70),date,goals,assists,pim,penaltyKnown,scoringKnown,result: p.key==='sparse'&&i===3?null:result,goalie:!!p.goalie,saves,ga,evidence:p.key==='goalie'?{appearanceVerified:true,shotsVerified:true,timeOnIceVerified:true,toiSeconds:3600,winVerified:true,shutoutVerified:true,starsVerified:true,stars:i%9===0?1:0}:!p.goalie&&p.key!=='sparse'?{starsVerified:true,stars:i%9===0?1:0}:null};
 });
}
export function fixtureFactRows(p,orgId){return performanceFixtureGames(p,orgId).map(g=>({game_id:g.gameId,role:g.goalie?'goalie':'skater',team_id:g.teamId,competition_id:g.competitionId,season_id:g.seasonId,group_id:g.groupId,phase_id:g.phaseId,played_on:g.date,started_at:g.date+'T18:00:00',fact:{name:g.name,team:g.team,opponent:g.opponent,opponentId:g.opponentId,season:g.season,goals:g.goalie||!g.scoringKnown?null:g.goals,assists:g.goalie||!g.scoringKnown?null:g.assists,pim:g.goalie||!g.penaltyKnown?null:g.pim,saves:g.goalie?g.saves:null,ga:g.goalie&&g.scoringKnown?g.ga:null,result:g.result,reportVerified:false,evidence:g.evidence?{...g.evidence,source:'synthetic-acceptance'}:null}}));}
export async function seedPerformanceFixtures({env,sql,organizations=['PHM'],scenarios=performanceScenarios}){
 if(env.DATABASE_URL)await assertAcceptanceDatabase(env);const repository=playerRepository({env,sql});
 for(const org of organizations){const orgId=env[`HMS_${org}_ORGANIZATION_ID`];if(!orgId)throw Error('Explicit fixture organization required');const existing=new Set((await sql.query('select game_id from games where organization_id=$1',[orgId])).map(r=>r.game_id));
  for(const p of scenarios)for(const g of performanceFixtureGames(p,orgId)){
   // Each organization's game IDs must differ, while player IDs may deliberately match.
   const gameId=org==='PHM'?g.gameId:performanceId((org==='V2A'?40000:20000)+p.n*200+Number.parseInt(g.gameId.slice(4,8),16)%200);
   if(existing.has(gameId))continue;
   const snapshot={acceptanceFixture:true,playerEvidenceSource:'synthetic-acceptance',playerEvidence:g.evidence?{[g.playerId]:g.evidence}:{},collections:{goals:g.scoringKnown,penalties:g.penaltyKnown,saves:g.key!=='goalie-unknown'},roster:[{id:g.playerId,teamId:g.teamId,name:g.name,isGoalie:g.goalie,position:g.goalie?'G':'F',number:27}]};
   const awayScore=g.goalie?g.ga:g.result==='LOSS'?5:2,homeScore=g.goalie?(g.ga===0?2:g.result==='WIN'?g.ga+2:g.result==='DRAW'?g.ga:Math.max(0,g.ga-1)):Math.max(g.goals,g.result==='LOSS'?1:g.result==='DRAW'?2:5),actualResult=homeScore>awayScore?'WIN':homeScore<awayScore?'LOSS':'DRAW';
   const queries=[sql.query(`insert into games(game_id,organization_id,competition_id,season_id,group_id,phase_id,status,played_on,started_at,home_team_id,away_team_id,home_team_name,away_team_name,home_score,away_score,competition_name,season_name,group_name,phase_name,event_snapshot) values($1,$2,$3,$4,$5,$6,'FINISHED',$7,$8,$9,$10,$11,$12,$13,$14,'DEMO V2a Cup',$15,'DEMO Group','DEMO Regular',$16)`,[gameId,orgId,g.competitionId,g.seasonId,g.groupId,g.phaseId,g.date,g.date+'T18:00',g.teamId,g.opponentId,g.team,g.opponent,homeScore,awayScore,g.season,JSON.stringify(snapshot)])];
   if(g.result)queries.push(sql.query(`insert into team_game_stats(game_id,team_id,team_name,side,goals,goals_against,score_difference,lineup_size,result,primary_color) values($1,$2,$3,'HOME',$5,$6,$7,1,$4,'#167b89')`,[gameId,g.teamId,g.team,actualResult,homeScore,awayScore,homeScore-awayScore]));
   queries.push(g.goalie?sql.query('insert into goalie_game_stats(game_id,player_id,team_id,player_name,saves,goals_against) values($1,$2,$3,$4,$5,$6)',[gameId,g.playerId,g.teamId,g.name,g.saves,g.ga]):sql.query('insert into player_game_stats(game_id,player_id,team_id,player_name,goals,assists,pim) values($1,$2,$3,$4,$5,$6,$7)',[gameId,g.playerId,g.teamId,g.name,g.goals,g.assists,g.pim]));
   if(sql.transaction)await sql.transaction(queries);else await Promise.all(queries);
  }
  for(let n=0;n<20;n++){const r=await repository.drain(orgId,{limit:50});if(r.failures.length)throw Error('Fixture aggregation failed: '+JSON.stringify(r.failures));if(!r.processed)break;}
  for(const p of scenarios){const state=await repository.state(orgId,performanceId(p.n));if(!state.public&&!p.private)await repository.updatePublication(orgId,performanceId(p.n),{revision:Number(state.policy_revision),public:true,portraitAllowed:false});}
 }
 return organizations.flatMap(org=>scenarios.map(p=>({org:org.toLowerCase(),role:p.goalie?'goalie':'skater',playerId:performanceId(p.n),name:p.name,private:!!p.private,scenario:p.scenario,url:'/players/'+org.toLowerCase()+'/'+performanceId(p.n)+'?modules=overview,form,milestones,rankings,records,development,fair-play,opponents,breakdown,games'})));
}
