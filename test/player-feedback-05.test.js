import test from 'node:test';import assert from 'node:assert/strict';
import {recordedPlayerSourceFact} from '../src/domain/player-recorded-source.js';
import {refreshRecordedPlayerFact} from '../src/app/player-source-sync.js';
import {aggregatePlayerFacts,playerOverview} from '../src/domain/player-intelligence.js';
import {calculatePerformance} from '../src/domain/player-performance.js';
import {prepareAchievements} from '../src/domain/player-achievements.js';
import {playerDatabase,insertPlayerGame,id} from '../scripts/player-test-support.mjs';
const game={gameId:id(100),playedOn:'2026-10-10',homeTeamId:id(20),awayTeamId:id(21),homeScore:3,awayScore:8};
const row=(player=50)=>({organization_id:id(1),player_id:id(player),team_id:id(20),game_id:id(100),role:'goalie',competition_id:id(11),season_id:id(10),group_id:id(30),phase_id:id(40),played_on:game.playedOn,fact:{name:'Synthetic keeper',saves:27,ga:0,pim:null,result:'LOSS'}});
const source=()=>({status:'FINISHED',startDate:game.playedOn,HomeTeam:{teamId:id(20)},AwayTeam:{teamId:id(21)},HomeTeamGoals:3,AwayTeamGoals:8,HomeTeamSaves:27,AwayTeamSaves:20,Lineups:[50,51].map(n=>({Player:{playerId:id(n)},teamId:id(20),ListPosition:{isGoalie:true}})),GameStars:[{Player:{playerId:id(50)},teamId:id(20)}],GameEvents:[{entity:'GameEventPenalty',penalizedTeamId:id(20),PenalizedPlayer:{playerId:id(50)},duration:'00:01:45'}]});

test('both lineup keepers get team fallback counts; Stars and PIM stay individual',()=>{
 const raw=source(),a=recordedPlayerSourceFact(game,raw,row()),b=recordedPlayerSourceFact(game,raw,row(51));
 for(const f of [a,b]){assert.equal(f.saves,27);assert.equal(f.ga,8);assert.equal(f.goalieStatisticsBasis.ga,'team-lineup-fallback');}
 assert.equal(a.pim,1.75);assert.equal(b.pim,0);assert.equal(a.evidence.stars,1);assert.equal(b.evidence.stars,0);
 const o=playerOverview(aggregatePlayerFacts([{...row(),fact:a}]).buckets,'goalie'),p=calculatePerformance([{...row(),fact:a}],{role:'goalie'}),hall=prepareAchievements([{...row(),fact:a}]).projections[0].projection;
 assert.equal(o.appearances.value,1);assert.equal(o.savePercentage.value,100*27/35);assert.equal(o.pim.value,1.75);assert.equal(o.stars.value,1);
 assert.equal(p.form.windows[5].metrics.appearances,1);assert.equal(p.form.windows[5].metrics.savePercentage,o.savePercentage.value);assert.equal(p['fair-play'].pim,1.75);
 assert.equal(hall.families.find(f=>f.id==='appearances').value,1);assert.equal(hall.families.find(f=>f.id==='saves').value,27);assert.equal(hall.families.find(f=>f.id==='stars').value,1);
});
test('complete individual events take priority over team fallback for both keepers',()=>{
 const raw=source();raw.HomeTeamSaves=2;raw.AwayTeamGoals=2;
 raw.GameEvents=[50,51].flatMap(n=>[{entity:'GameEventSave',savedByTeamId:id(20),SavedByPlayer:{playerId:id(n)}},{entity:'GameEventGoal',scoredByTeamId:id(21),AllowedByPlayer:{playerId:id(n)}}]);
 for(const n of [50,51]){const f=recordedPlayerSourceFact({...game,awayScore:2},raw,row(n));assert.equal(f.saves,1);assert.equal(f.ga,1);assert.equal(f.goalieStatisticsBasis.ga,'individual-events');}
});
test('historical missing position retains canonical role; source identity and explicit role conflicts reject',()=>{
 const raw=source();raw.Lineups[0].ListPosition=null;assert.equal(recordedPlayerSourceFact(game,raw,row()).ga,8);
 raw.Lineups[0].ListPosition={isGoalie:false};assert.throws(()=>recordedPlayerSourceFact(game,raw,row()),/role\/team/);
 assert.throws(()=>recordedPlayerSourceFact({...game,homeScore:4},raw,row()),/identity/);
});
test('a listed keeper with no individual events gets team totals rather than another keeper zero/shutout',()=>{
 const raw=source();raw.HomeTeamSaves=1;raw.AwayTeamGoals=1;raw.GameEvents=[{entity:'GameEventSave',savedByTeamId:id(20),SavedByPlayer:{playerId:id(50)}},{entity:'GameEventGoal',scoredByTeamId:id(21),AllowedByPlayer:{playerId:id(50)}}];
 const f=recordedPlayerSourceFact({...game,awayScore:1},raw,row(51));assert.equal(f.saves,1);assert.equal(f.ga,1);assert.equal(f.goalieStatisticsBasis.ga,'team-lineup-fallback');
});
test('source known zero Stars differs from absent field; unavailable duration is not zero PIM',()=>{
 const raw=source();raw.GameStars=[];assert.equal(recordedPlayerSourceFact(game,raw,row()).evidence.stars,0);
 delete raw.GameStars;assert.equal(recordedPlayerSourceFact(game,raw,row()).evidence.stars,undefined);
 raw.GameEvents[0].duration=null;assert.equal(recordedPlayerSourceFact(game,raw,row()).pim,null);
});
test('SQL log and preparation recover legacy GA and goalie penalties without modifying canonical storage',async()=>{
 const {pg,repo}=await playerDatabase();try{await insertPlayerGame(pg,{goalie:true});
 await pg.query('update games set event_snapshot=event_snapshot || $2::jsonb where game_id=$1',[id(100),JSON.stringify({events:[{type:'save',teamId:id(20),player:{id:id(50)}},{type:'penalty',teamId:id(20),player:{id:id(50)},penaltyMinutes:1.75}]})]);
 let g=(await repo.games(id(1),id(50),{role:'goalie'},{limit:20}))[0];assert.equal(g.fact.ga,1);assert.equal(g.fact.saves,1);assert.equal(g.fact.pim,1.75);
 assert.equal((await repo.drain(id(1),{playerIds:[id(50)]})).saved,1);const o=playerOverview((await repo.state(id(1),id(50))).projection.buckets,'goalie');assert.equal(o.appearances.value,1);assert.equal(o.savePercentage.value,50);assert.equal(o.pim.value,1.75);
 assert.equal((await pg.query('select fact from player_intelligence_facts where player_id=$1',[id(50)])).rows[0].fact.pim,null);
 }finally{await pg.close();}
});
test('targeted evidence operation cannot alter another identity or create an unknown contribution',async()=>{
 const {pg,sql}=await playerDatabase();try{await insertPlayerGame(pg,{goalie:true});
 const raw={...source(),HomeTeamGoals:2,AwayTeamGoals:1},input={seasonId:id(10),gameIds:[id(100)],playerIds:[id(50)]},options={sql,fetchPublicGameMetadata:async()=>raw};
 const preview=await refreshRecordedPlayerFact({id:id(1)},{...input,dryRun:true},options);await assert.rejects(refreshRecordedPlayerFact({id:id(1)},input,options),/preimage/);
 const first=await refreshRecordedPlayerFact({id:id(1)},{...input,expectedFactHash:preview.beforeHash},options);assert.equal(first.changed,1);
 const generation=(await sql.query('select generation from player_intelligence_state where player_id=$1',[id(50)]))[0].generation;
 assert.equal((await refreshRecordedPlayerFact({id:id(1)},{...input,expectedFactHash:first.afterHash},options)).changed,0);assert.equal((await sql.query('select generation from player_intelligence_state where player_id=$1',[id(50)]))[0].generation,generation);
 await assert.rejects(refreshRecordedPlayerFact({id:id(1)},{...input,restoreFact:preview.before,expectedFactHash:preview.beforeHash},options),/preimage/);const restored=await refreshRecordedPlayerFact({id:id(1)},{...input,restoreFact:preview.before,expectedFactHash:first.afterHash},options);assert.equal(restored.changed,1);assert.equal(restored.afterHash,preview.beforeHash);
 await assert.rejects(refreshRecordedPlayerFact({id:id(2)},input,options),/owned/);
 await assert.rejects(refreshRecordedPlayerFact({id:id(1)},{...input,playerIds:[id(51)]},options),/owned/);
 }finally{await pg.close();}
});
