// Explicitly synthetic acceptance fixtures. No biographies, photographs or official rankings.
import {playerRepository} from '../../src/infrastructure/player-intelligence-repository.js';
import {toolStore} from '../../src/infrastructure/tool-instances.js';
import {portalSettings} from '../../src/app/public-portal.js';
import {assertAcceptanceDatabase} from './preview-environment.js';
export const fixtureId=n=>`aaaa${(n<10000?String(n):n.toString(16)).padStart(4,'0')}-1111-4111-8111-111111111111`;
export const fixtureProfiles=[
 {org:'phm',n:50,name:'DEMO · Adam Veterán',scenario:'Experienced skater · 160 games / 4 seasons',games:160},
 {org:'phm',n:51,name:'DEMO · Tomáš Přestup',scenario:'Multi-team skater · 80 games / 2 teams',games:80,multi:true},
 {org:'phm',n:52,name:'DEMO · Matěj Brankář',scenario:'Goalie · 60 recorded lineups',games:60,goalie:true},
 {org:'phm',n:53,name:'DEMO · Jan Nováček',scenario:'Rookie · one recorded game',games:1},
 {org:'phm',n:54,name:'DEMO · Pavel Bez Fotografie',scenario:'Missing portrait / incomplete events',games:20,sparse:true},
 {org:'phm',n:55,name:'DEMO · Neveřejný Test',scenario:'Private publication/revocation test',games:1,private:true},
 {org:'euchl',n:50,name:'DEMO · Alex Univerzita',scenario:'EUCHL synthetic context · same player ID, isolated identity',games:40,multi:true},
 {org:'euchl',n:56,name:'DEMO · David Student',scenario:'EUCHL goalie · sparse source',games:8,goalie:true,sparse:true},
];
export async function seedFixtures({env,sql}){
 await assertAcceptanceDatabase(env);const repo=playerRepository({env,sql}),store=toolStore({env,sql,tool:'public-portal-preview'});
 const existing=new Set((await sql.query('select game_id from games')).map(r=>r.game_id));
 for(const p of fixtureProfiles){
  const orgId=env[`HMS_${p.org.toUpperCase()}_ORGANIZATION_ID`];
  for(let i=0;i<p.games;i++){
   const game=fixtureId((p.org==='phm'?1000:5000)+p.n*170+i),team=fixtureId(p.multi&&i<p.games/2?22:20),opponent=fixtureId(21),season=fixtureId(10+Math.floor(i/40)),date=new Date(Date.UTC(2023+Math.floor(i/40),8,1+i%40)).toISOString().slice(0,10),roster=[{id:fixtureId(p.n),teamId:team,isGoalie:!!p.goalie,name:p.name,number:p.n%30+1,position:p.goalie?'G':'F'}];
   if(existing.has(game))continue;
   await sql.transaction([
    sql.query(`insert into games(game_id,organization_id,competition_id,season_id,group_id,phase_id,status,played_on,started_at,home_team_id,away_team_id,home_team_name,away_team_name,home_score,away_score,competition_name,season_name,group_name,phase_name,event_snapshot) values($1,$2,$3,$4,$5,$6,'FINISHED',$7,$8,$9,$10,$11,'DEMO Bears',3,2,'DEMO Acceptance Cup',$12,'DEMO Division','DEMO Regular',$13) on conflict(game_id) do nothing`,[game,orgId,fixtureId(11),season,fixtureId(30),fixtureId(40),date,date+'T18:00',team,opponent,team===fixtureId(22)?'DEMO Falcons':'DEMO Wolves',`${2023+Math.floor(i/40)}/${24+Math.floor(i/40)}`,JSON.stringify({collections:{goals:!p.sparse,saves:!p.sparse,penalties:!p.sparse},roster})]),
    sql.query(`insert into team_game_stats(game_id,team_id,team_name,side,goals,goals_against,score_difference,lineup_size,result,primary_color) values($1,$2,$3,'HOME',3,2,1,1,'WIN',$4) on conflict do nothing`,[game,team,team===fixtureId(22)?'DEMO Falcons':'DEMO Wolves',team===fixtureId(22)?'#bd7534':'#167b89']),
    p.goalie?sql.query('insert into goalie_game_stats(game_id,player_id,team_id,player_name,saves,goals_against) values($1,$2,$3,$4,$5,2) on conflict do nothing',[game,fixtureId(p.n),team,p.name,22+i%15]):sql.query('insert into player_game_stats(game_id,player_id,team_id,player_name,goals,assists,pim) values($1,$2,$3,$4,$5,$6,$7) on conflict do nothing',[game,fixtureId(p.n),team,p.name,i%3,i%2,i%5===0?2:0])
   ]);
  }
  console.log('Seeded '+p.org+' '+p.scenario);
 }
 for(const org of ['PHM','EUCHL']){
  const orgId=env[`HMS_${org}_ORGANIZATION_ID`];for(let n=0;n<20;n++){const r=await repo.drain(orgId,{limit:50});if(!r.processed)break;if(r.failures.length)throw Error('Fixture aggregation failed');}
  for(const p of fixtureProfiles.filter(p=>p.org===org.toLowerCase())){const s=await repo.state(orgId,fixtureId(p.n));if(!s.public&&!p.private)await repo.updatePublication(orgId,fixtureId(p.n),{revision:Number(s.policy_revision),public:true,portraitAllowed:false});}
  if(!await store.get(org,'main')){
   const seasons=await sql.query('select distinct season_id from games where organization_id=$1 order by season_id',[orgId]);
   const widget=(id,mode,extra={})=>({widgetType:'player-profile',widgetInstanceId:id,placement:mode==='context'?'competition':'home',scope:{},playerSelection:{mode,...(mode==='fixed'?{playerId:fixtureId(50)}:{})},...extra});
   const config=portalSettings({title:org+' · Player Universe Preview',description:'DEMO: synthetic sporting fixtures. Not official career records.',seasonIds:seasons.map(s=>s.season_id),defaultSeasonId:fixtureId(10),sections:['home'],color:'#167b89',lang:'cs',extras:'',widgets:[widget('acceptance-fixed','fixed'),widget('acceptance-search','search'),widget('acceptance-context','context')]});
   const draft=await store.save(org,'main',config,0,null);await store.publish(org,'main',draft.revision);
  }
 }
 return fixtureProfiles.map(p=>({org:p.org,playerId:fixtureId(p.n),name:p.name,scenario:p.scenario,private:!!p.private,url:`/players/${p.org}/${fixtureId(p.n)}`}));
}
