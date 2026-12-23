import {toolSchema} from '../src/infrastructure/tool-instances.js';
// Isolated PostgreSQL fixtures. Synthetic QA data, no environment or network reads.
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {playerRepository} from '../src/infrastructure/player-intelligence-repository.js';
export const id=n=>`${String(n).padStart(8,'0')}-1111-4111-8111-111111111111`;
export const playerTestEnv={HMS_PHM_ORGANIZATION_ID:id(1),HMS_EUCHL_ORGANIZATION_ID:id(2),HMS_PHM_PORTAL_ADMIN_SECRET:'test-only',HMS_EUCHL_PORTAL_ADMIN_SECRET:'euchl-test'};
export async function playerDatabase({includePlayerMigration=true}={}){
 const pg=new PGlite();await pg.exec(toolSchema);for(const f of ['001_mvp.sql','002_media_context.sql','003_vercel_public_feed.sql','004_fractional_penalty_minutes.sql','005_extended_insights.sql','005_game_event_snapshot.sql'])await pg.exec(await readFile(new URL('../db/migrations/'+f,import.meta.url),'utf8'));
 if(includePlayerMigration)for(const name of ['010_player_intelligence.sql','011_player_performance.sql','012_player_hockey.sql','013_player_achievements.sql'])await pg.exec(await readFile(new URL('../db/migrations/'+name,import.meta.url),'utf8'));
 const sql={query:async(t,v=[])=>(await pg.query(t,v)).rows};return {pg,sql,repo:playerRepository({sql,env:playerTestEnv})};
}
export async function insertPlayerGame(pg,{game=100,org=1,team=20,season=10,player=50,goals=2,goalie=false,sparse=false,photo=null}={}){
 const roster=[{id:id(player),teamId:id(team),isGoalie:goalie,name:goalie?'Matěj Brankář':'Štěpán Hokejista',number:27,position:goalie?'G':'F',imageUrl:photo}];
 await pg.transaction(async tx=>{
  await tx.query(`insert into games(game_id,organization_id,competition_id,season_id,group_id,phase_id,status,played_on,started_at,home_team_id,away_team_id,home_team_name,away_team_name,home_score,away_score,competition_name,season_name,group_name,phase_name,event_snapshot) values($1,$2,$3,$4,$5,$6,'FINISHED','2026-10-10','2026-10-10 18:00',$7,$8,'HMS Wolves','HMS Bears',2,1,'HMS Cup','2026/27','Division A','Regular',$9)`,[id(game),id(org),id(11),id(season),id(30),id(40),id(team),id(21),JSON.stringify({collections:{goals:!sparse,saves:!sparse,penalties:!sparse},roster})]);
  await tx.query(`insert into team_game_stats(game_id,team_id,team_name,side,goals,goals_against,score_difference,lineup_size,result,primary_color) values($1,$2,'HMS Wolves','HOME',2,1,1,1,'WIN','#167b89')`,[id(game),id(team)]);
  if(!goalie)await tx.query(`insert into player_game_stats(game_id,player_id,team_id,player_name,goals,assists,pim,player_image_url) values($1,$2,$3,'Štěpán Hokejista',$4,1,0,$5)`,[id(game),id(player),id(team),goals,photo]);
 });
}
