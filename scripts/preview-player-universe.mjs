// Local-only PGlite database + explicitly synthetic sporting fixtures.
// No inherited DATABASE_URL, HMS token or live writes. Never import this into runtime.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {server as application} from '../src/server.js';
import {createPlayersHandler} from '../src/web/players-handler.js';
import {createPublicPortalHandler} from '../src/web/public-portal-handler.js';
import {createWidgetsHandler} from '../src/web/widgets-handler.js';
import {createPlayerIntelligence} from '../src/app/player-intelligence.js';
import {id,playerTestEnv,playerDatabase,insertPlayerGame} from './player-test-support.mjs';
export async function createPlayerPreview(){
 const {pg,sql,repo}=await playerDatabase(),env={...playerTestEnv,HMS_PHM_API_TOKEN:'synthetic-local',HMS_EUCHL_API_TOKEN:'synthetic-local'};
 for(let game=100;game<127;game++)await insertPlayerGame(pg,{game,team:game<120?20:22,season:game<120?10:12,goals:game%3});
 await insertPlayerGame(pg,{game:200,player:51,goalie:true});await insertPlayerGame(pg,{game:201,player:52,sparse:true});
 await insertPlayerGame(pg,{game:202,player:53,goalie:true});
 await pg.query("update player_intelligence_facts set fact=jsonb_set(fact,'{name}','\"Jan Neveřejný\"') where player_id=$1",[id(53)]);
 await insertPlayerGame(pg,{game:300,org:2,player:50});
 let publicReports=[];try{publicReports=JSON.parse(await readFile(new URL('../artifacts/player-universe/public-reports.json',import.meta.url),'utf8'));}catch{/* Optional read-only public evidence, never required for synthetic QA. */}
 for(const d of publicReports)await pg.transaction(async tx=>{
  const roster=[...d.players.map(p=>({...p,isGoalie:false})),...d.goalies.map(p=>({...p,isGoalie:true}))].map(p=>({id:p.id,teamId:p.teamId,name:p.name,isGoalie:p.isGoalie,imageUrl:p.imageUrl}));
  await tx.query(`insert into games(game_id,organization_id,competition_id,season_id,group_id,phase_id,status,played_on,started_at,home_team_id,away_team_id,home_team_name,away_team_name,home_score,away_score,competition_name,season_name,group_name,phase_name,event_snapshot) values($1,$2,$3,$4,$5,$6,'FINISHED',$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,[d.gameId,id(1),d.competitionId,d.seasonId,d.groupId,d.phaseId,d.playedOn,d.playedOn+'T'+(d.startTime??'18:00'),d.home.id,d.away.id,d.home.name,d.away.name,d.home.score,d.away.score,d.competition,d.season,d.group,d.phase,JSON.stringify({collections:{goals:true,penalties:false,saves:true},roster})]);
  for(const [side,t]of [['HOME',d.home],['AWAY',d.away]])await tx.query(`insert into team_game_stats(game_id,team_id,team_name,side,goals,goals_against,score_difference,lineup_size,result,team_logo_url,primary_color) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,[d.gameId,t.id,t.name,side,t.score,side==='HOME'?d.away.score:d.home.score,t.score-(side==='HOME'?d.away.score:d.home.score),t.lineupSize,t.score>(side==='HOME'?d.away.score:d.home.score)?'WIN':'LOSS',t.logoUrl,t.color]);
  for(const p of d.players)await tx.query('insert into player_game_stats(game_id,player_id,team_id,player_name,goals,assists,pim,player_image_url) values($1,$2,$3,$4,$5,$6,$7,$8)',[d.gameId,p.id,p.teamId,p.name,p.goals,p.assists,p.penaltyMinutes??0,p.imageUrl]);
  for(const p of d.goalies)if(p.statisticsBasis==='recorded-events')await tx.query('insert into goalie_game_stats(game_id,player_id,team_id,player_name,saves,goals_against,player_image_url) values($1,$2,$3,$4,$5,$6,$7)',[d.gameId,p.id,p.teamId,p.name,p.saves,p.goalsAgainst,p.imageUrl]);
 });
 for(const org of [1,2]){for(let n=0;n<10;n++){if((await repo.drain(id(org))).processed<5)break;}}
 for(const player of [50,51,52])await repo.updatePublication(id(1),id(player),{revision:0,public:true,portraitAllowed:false});
 for(const player of [...new Set(publicReports.flatMap(d=>[...d.players,...d.goalies].map(p=>p.id)))])await repo.updatePublication(id(1),player,{revision:0,public:true,portraitAllowed:true});
 // Approved preview photo is optional and provided by the caller, never scraped.
 const season={seasonId:id(10),competitionId:id(11),competition:'HMS Cup',season:'2026/27',name:'HMS Cup · 2026/27'},older={...season,seasonId:id(12),season:'2025/26',name:'HMS Cup · 2025/26'};
 const widget={widgetType:'player-profile',widgetInstanceId:'player-demo',enabled:true,placement:'home',scope:{},playerSelection:{mode:'fixed',playerId:id(50)},modules:['overview','breakdown','rankings','games']};
 const config={title:'HMS Player Universe · Local QA',description:'Synthetic QA data / Syntetická testovací data',seasonIds:[id(10),id(12)],defaultSeasonId:id(10),sections:['home'],color:'#147c88',lang:'cs',extras:'',widgets:[widget]};
 let instance={revision:1,draft:structuredClone(config),published:structuredClone(config)};
 const store={get:async()=>structuredClone(instance),save:async(o,k,d,r)=>{if(r!==instance.revision)return null;instance={...instance,draft:d,revision:r+1};return structuredClone(instance);},publish:async(o,k,r)=>{if(r!==instance.revision)return null;instance={...instance,published:structuredClone(instance.draft),revision:r+1};return structuredClone(instance);},unpublish:async(o,k,r)=>{if(r!==instance.revision)return null;instance={...instance,published:null,revision:r+1};return structuredClone(instance);}};
 const directory={teams:[{id:id(20),name:'HMS Wolves',groupIds:[id(30)]},{id:id(22),name:'HMS Wolves II',groupIds:[id(30)]}],groups:[{id:id(30),name:'Division A',phases:[{id:id(40),name:'Regular'}]}],venues:[]};
 const official=[{PlayerId:id(50),TeamId:id(20),FirstName:'Štěpán',LastName:'Hokejista',Team:'HMS Wolves',GP:20,G:19,A:20,P:39,Stars:3},{PlayerId:id(54),TeamId:id(20),FirstName:'Test',LastName:'Peer',Team:'HMS Wolves',GP:20,G:15,A:20,P:35,Stars:3}];
 const options={env,sql,playerRepository:repo,store,portalCatalog:async()=>({items:[season,older]}),portalDirectory:async()=>directory,portalBranding:async()=>null,loadSponsorCatalog:async()=>({items:[],teams:[]}),fetchImpl:async()=>({ok:true,json:async()=>official})};
 const service=createPlayerIntelligence(options);await service.refreshRankings('phm',{range:'season',seasonId:id(10),role:'skater'});
 const players=createPlayersHandler(options),portal=createPublicPortalHandler(options),widgets=createWidgetsHandler(options),fallback=application.listeners('request')[0];
 const server=createServer(async(req,res)=>{
  const u=new URL(req.url,'http://localhost');
  if(['/api/players','/api/widgets','/api/portal'].includes(u.pathname)){
   req.query=Object.fromEntries(u.searchParams);if(req.method==='POST'){let s='';for await(const c of req)s+=c;req.body=s;}
   const response={setHeader:(k,v)=>res.setHeader(k,v),status(c){res.statusCode=c;return this;},json(v){res.setHeader('content-type','application/json; charset=utf-8');res.end(JSON.stringify(v));},send(v){res.end(v);}};
   return ({'/api/players':players,'/api/portal':portal,'/api/widgets':widgets})[u.pathname](req,response);
  }
  if(u.pathname.startsWith('/api/')||!(/\.(js|css|woff2|png|svg|webp)$/.test(u.pathname)||/^\/players\/[a-z0-9-]+\/[a-f0-9-]{36}$/i.test(u.pathname)||/^\/widgets\/[a-z0-9-]+\/[a-z0-9-]+$/.test(u.pathname)||/^\/league\/[a-z0-9-]+$/.test(u.pathname)||['/control/apps/player-profiles','/control/apps/public-portal'].includes(u.pathname))){res.writeHead(404);res.end('Isolated preview: this route is disabled.');return;}
  return fallback(req,res);
 });
 return {server,pg,sql,repo,service,store,id,env,close:async()=>{await new Promise(r=>server.close(r));await pg.close();}};
}
if(process.argv.includes('--serve')){const preview=await createPlayerPreview();preview.server.listen(3021,'127.0.0.1',()=>console.log('Isolated Player Universe QA: http://127.0.0.1:3021/players/phm/'+id(50)+' · test code: test-only · synthetic data · no upstream access'));}
