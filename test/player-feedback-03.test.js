import test from 'node:test';import assert from 'node:assert/strict';
import {sourcePlayerEvidence,verifiedGameStars} from '../src/domain/player-source-evidence.js';
import {refreshPlayerGameEvidence} from '../src/app/player-source-sync.js';
import {aggregatePlayerFacts,profileProjection} from '../src/domain/player-intelligence.js';
import {calculatePerformance} from '../src/domain/player-performance.js';
import {prepareAchievements} from '../src/domain/player-achievements.js';
import {playerDatabase,id,insertPlayerGame,playerTestEnv} from '../scripts/player-test-support.mjs';
import {toolSchema} from '../src/infrastructure/tool-instances.js';
import {createPlayerIntelligence} from '../src/app/player-intelligence.js';
import {normalizeHmsGame} from '../src/hms/normalize.js';
import {gameEvents,lineup} from '../src/fixtures/zbraslav-kosti.js';
const game={gameId:id(100),playedOn:'2026-10-10',homeTeamId:id(20),awayTeamId:id(21),homeScore:2,awayScore:1};
const roster=[{id:id(50),teamId:id(20),isGoalie:false}];
const photo='https://prod-hms-wootera.s3.eu-central-1.amazonaws.com/Player_DEMO_new_[size]';
const raw=()=>({status:'FINISHED',startDate:game.playedOn,HomeTeam:{teamId:id(20)},AwayTeam:{teamId:id(21)},HomeTeamGoals:2,AwayTeamGoals:1,Lineups:[{teamId:id(20),Player:{playerId:id(50).toUpperCase(),logoUrl:photo}}],GameStars:[{teamId:id(20),Player:{playerId:id(50).toUpperCase()}}]});

test('real GameStars shape binds game/team/roster identity; absent is unknown and empty is verified zero',()=>{
 const stars=sourcePlayerEvidence(game,raw(),roster);assert.equal(stars.evidence[id(50)].stars,1);assert.equal(stars.players[0].portraitUrl,photo.replace('[size]','cropped_md'));
 assert.throws(()=>sourcePlayerEvidence({...game,awayScore:7},raw(),roster));assert.throws(()=>sourcePlayerEvidence({...game,gameId:id(199)},{...raw(),gameId:id(100)},roster));
 assert.equal(sourcePlayerEvidence(game,{...raw(),GameStars:[]},roster).evidence[id(50)].stars,0);
 assert.equal(sourcePlayerEvidence(game,{...raw(),GameStars:undefined},roster).starsKnown,false);
 assert.equal(sourcePlayerEvidence(game,{...raw(),GameStars:[{teamId:id(21),Player:{playerId:id(50)}}]},roster).starsKnown,false);
 assert.equal(sourcePlayerEvidence(game,{...raw(),GameStars:[...raw().GameStars,...raw().GameStars]},roster).starsKnown,false);
 assert.equal(verifiedGameStars({source:'untrusted',starsVerified:true,stars:1}),null);assert.equal(verifiedGameStars({source:'verified-source',starsVerified:true,stars:0}),0);
});
test('normal finished-game import reuses its fetched public GameStars and portrait without extra reads',()=>{
 const baseline=normalizeHmsGame(gameEvents,lineup),p=baseline.players[0];
 const metadata={status:'FINISHED',startDate:baseline.playedOn,HomeTeam:{teamId:baseline.homeTeamId},AwayTeam:{teamId:baseline.awayTeamId},HomeTeamGoals:baseline.homeScore,AwayTeamGoals:baseline.awayScore,GameEvents:[],Lineups:baseline.players.map(p=>({teamId:p.teamId,Player:{playerId:p.playerId,logoUrl:photo}})),GameStars:[{teamId:p.teamId,Player:{playerId:p.playerId}}]};
 const prepared=normalizeHmsGame(gameEvents,lineup,null,metadata);assert.equal(prepared.eventSnapshot.playerEvidence[p.playerId.toLowerCase()].stars,1);assert.equal(prepared.homeScore,baseline.homeScore);assert.equal(prepared.playerStats[0].playerImageUrl,photo.replace('[size]','cropped_md'));assert.equal(prepared.players[0].playerImageUrl,photo.replace('[size]','cropped_md'));
});

test('bounded metadata correction feeds overview, performance, Hall, log and revisions without reimport',async()=>{
 const {pg,sql,repo}=await playerDatabase();try{await pg.exec(toolSchema);await insertPlayerGame(pg);await repo.drain(id(1));await repo.updatePublication(id(1),id(50),{revision:0,public:true,portraitAllowed:true});const config={id:id(1)},options={sql,repository:repo,fetchPublicGameMetadata:async()=>raw()};
 const logo='https://prod-hms-wootera.s3.eu-central-1.amazonaws.com/Team_DEMO_cropped_md';await pg.query("insert into team_game_stats(game_id,team_id,team_name,side,goals,goals_against,score_difference,lineup_size,result,team_logo_url) values($1,$2,'HMS Bears','AWAY',1,2,-1,1,'LOSS',$3)",[id(100),id(21),logo]);
 const corrected=await refreshPlayerGameEvidence(config,{seasonId:id(10),gameIds:[id(100)]},options);assert.equal(corrected.changed,1);await repo.drain(id(1));
 const service=createPlayerIntelligence({env:playerTestEnv,playerRepository:repo}),p=await service.profile('phm',{playerId:id(50)});assert.equal(p.overview.stars.value,1);assert.equal(p.identity.portraitUrl,photo.replace('[size]','cropped_md'));
 const games=await service.games('phm',{playerId:id(50)});assert.equal(games.items[0].stars,1);assert.equal(games.items[0].points,3);assert.equal(games.items[0].opponentLogoUrl,logo);
 const rows=(await pg.query('select f.*,f.played_on::text,g.event_snapshot from player_intelligence_facts f join games g using(game_id)')).rows;
 const perf=calculatePerformance(rows,{role:'skater',range:'career'});assert.equal(perf.milestones.items.find(m=>m.metric==='stars').value,1);
 const hall=prepareAchievements(rows);assert.equal(hall.occurrences.find(o=>o.id==='GAME_STAR').gameId,id(100));assert.equal(hall.projections[0].projection.families.find(f=>f.id==='stars').value,1);
 const generation=(await repo.state(id(1),id(50))).generation;assert.equal((await refreshPlayerGameEvidence(config,{seasonId:id(10),gameIds:[id(100)]},options)).changed,0);assert.equal((await repo.state(id(1),id(50))).generation,generation);
 options.fetchPublicGameMetadata=async()=>({...raw(),GameStars:[]});await refreshPlayerGameEvidence(config,{seasonId:id(10),gameIds:[id(100)]},options);await repo.drain(id(1));assert.equal((await service.profile('phm',{playerId:id(50)})).overview.stars.value,0);
 await assert.rejects(refreshPlayerGameEvidence({id:id(2)},{seasonId:id(10),gameIds:[id(100),id(101)]},options),TypeError);assert.equal((await refreshPlayerGameEvidence({id:id(2)},{seasonId:id(10),gameIds:[id(100)]},options)).processed,0);
 }finally{await pg.close();}
});

test('portrait-only metadata is changed-data-only, survives statistical rebuild and retains permission denial',async()=>{
 const {pg,repo}=await playerDatabase();try{await insertPlayerGame(pg);await repo.drain(id(1));const generation=(await repo.state(id(1),id(50))).generation;
 assert.equal((await repo.saveMetadata(id(1),[{playerId:id(50),portraitUrl:null,source:'hms-official-table'}])).length,1);assert.equal((await repo.saveMetadata(id(1),[{playerId:id(50),portraitUrl:null}])).length,0);
 assert.equal((await repo.saveMetadata(id(1),[{playerId:id(50),portraitUrl:photo,source:'hms-official-table'}])).length,1);assert.equal((await repo.saveMetadata(id(1),[{playerId:id(50),portraitUrl:photo}])).length,0);assert.equal((await repo.state(id(1),id(50))).generation,generation);
 const s=createPlayerIntelligence({env:playerTestEnv,playerRepository:repo});assert.equal((await s.profile('phm',{playerId:id(50)},{preview:true})).identity.portraitUrl,null);
 await repo.updatePublication(id(1),id(50),{revision:0,public:true,portraitAllowed:true});assert.equal((await s.profile('phm',{playerId:id(50)})).identity.portraitUrl,photo.replace('[size]','cropped_md'));
 await pg.query('update player_game_stats set goals=3 where player_id=$1',[id(50)]);await repo.drain(id(1));assert.equal((await s.profile('phm',{playerId:id(50)})).identity.portraitUrl,photo.replace('[size]','cropped_md'));
 await repo.saveMetadata(id(1),[{playerId:id(50),portraitUrl:null,source:'hms-official-table'}]);assert.equal((await s.profile('phm',{playerId:id(50)})).identity.portraitUrl,null);assert.equal((await repo.saveMetadata(id(2),[{playerId:id(50),portraitUrl:photo}])).length,0);
 }finally{await pg.close();}
});

test('team identity is deduplicated and scoped; selected team branding and external locks stay authoritative',()=>{
 const row=(n,team,season)=>({game_id:id(n),team_id:id(team),player_id:id(50),role:'skater',competition_id:id(11),season_id:id(season),group_id:id(30),phase_id:id(40),played_on:'2026-10-'+String(n-99).padStart(2,'0'),fact:{team:'DEMO '+team,color:team===20?'#ff0000':'#0000ff',goals:1,assists:1}});
 const cube=aggregatePlayerFacts([row(100,20,10),row(101,22,10),row(102,22,10),row(103,23,12)]),scope={range:'season',seasonId:id(10),role:'skater'};
 const p=profileProjection(cube,scope,{});assert.equal(p.teams.length,2);assert.equal(p.identity.teamId,id(22));const selected=profileProjection(cube,{...scope,teamId:id(20)},{});assert.equal(selected.identity.color,'#ff0000');assert.equal(selected.teams[0].teamId,id(20));assert.equal(selected.overview.goals.value,1);
 assert.equal(profileProjection(cube,{...scope,teamId:id(20)},{contextConstraints:{teamId:id(20)}}).teams.length,1);
});
