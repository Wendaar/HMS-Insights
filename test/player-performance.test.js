import test from 'node:test';
import assert from 'node:assert/strict';
import {nextMilestone,calculatePerformance,chronologicalStreak,performanceContexts,performanceModules} from '../src/domain/player-performance.js';
import {fixtureFactRows,performanceScenarios,performanceId as pid,seedPerformanceFixtures} from '../scripts/player-performance-fixtures.mjs';
import {playerDatabase,playerTestEnv,id,insertPlayerGame} from '../scripts/player-test-support.mjs';
import {createPlayerIntelligence} from '../src/app/player-intelligence.js';
import {playerRepository} from '../src/infrastructure/player-intelligence-repository.js';
import {scopeKey} from '../src/domain/player-intelligence.js';
import {normalizeWidget,playerModuleIds} from '../public/widgets/definitions.js';
const scope={range:'career',role:'skater'},scenario=key=>performanceScenarios.find(p=>p.key===key),rows=key=>fixtureFactRows(scenario(key),id(1));
test('metric ladders distinguish null/zero, exact rollover and monotonically extend beyond maximum',()=>{
 for(const [value,next]of [[0,5],[2,5],[18,20],[97,100],[100,125],[1000,1250],[1750,2000]]){const m=nextMilestone(value,'appearances');assert.equal(m.next,next);assert.ok(m.next>value);assert.equal(m.remaining,next-value);}
 assert.equal(nextMilestone(100,'appearances').attained,100);assert.equal(nextMilestone(1750,'appearances').attained,1750);assert.equal(nextMilestone(null,'goals'),null);assert.equal(nextMilestone(0,'goals').next,1);assert.equal(nextMilestone(0,'saves').next,25);assert.equal(nextMilestone(0,'stars').next,1);
 const large=nextMilestone(4000,'goals');assert.equal(large.next,4050);assert.equal(large.attained,4000);
});
test('approved veteran fixture reconciles form, progress, periods, Fair Play, records and opponents',()=>{
 const d=calculatePerformance(rows('veteran'),scope),m=Object.fromEntries(d.milestones.items.map(m=>[m.metric,m]));
 assert.equal(m.appearances.value,97);assert.equal(m.goals.value,49);assert.equal(m.points.value,124);assert.equal(m.goals.next,50);assert.equal(m.appearances.remaining,3);
 assert.deepEqual(['goals','assists','points'].map(k=>d.form.windows[5].metrics[k]),[2,5,7]);assert.equal(d.form.streaks.points.current,2);assert.equal(d.form.streaks.points.best,8);assert.equal(d['fair-play'].clean,80);assert.equal(d['fair-play'].known,97);assert.equal(d['fair-play'].streak.best,10);
 assert.equal(d.development.seasons.length,5);assert.equal(d.development.seasons.at(-1).metrics.ppg,23/17);assert.equal(d.development.seasons.at(-1).ongoing,null);assert.ok(d.development.seasons.at(-1).partial);assert.equal(d.coverage.complete,false);assert.equal(d.coverage.expected,null);
 assert.equal(d.records.items[0].value,2);assert.equal(d.records.items[1].value,4);assert.equal(d.opponents.items.length,5);assert.equal(d.opponents.items.reduce((n,p)=>n+p.observed,0),97);assert.ok(d.form.windows[5].games.every(g=>g.reportUrl===null));
});
test('unknown observations break streaks; tied runs preserve bounded source segments',()=>{
 const games=[true,true,null,true,true,false,true].map((v,i)=>({gameId:pid(i),v})),s=chronologicalStreak(games,g=>g.v);
 assert.equal(s.current,1);assert.equal(s.best,2);assert.equal(s.occurrences,2);assert.equal(s.segments.length,2);
 assert.equal(chronologicalStreak([{gameId:pid(1),v:null}],g=>g.v).best,0);
});
test('unknown penalty coverage is excluded from denominator and breaks continuity, never 100% of no data',()=>{
 const a=rows('sparse'),d=calculatePerformance(a,scope);assert.equal(d['fair-play'].known,8);assert.equal(d['fair-play'].excluded,4);
 a.forEach(g=>g.fact.pim=null);const n=calculatePerformance(a,scope)['fair-play'];assert.equal(n.cleanPercentage,null);assert.equal(n.pimPerKnownGame,null);assert.equal(n.next,null);
 const clean=calculatePerformance(rows('clean'),scope)['fair-play'];assert.equal(clean.cleanPercentage,100);assert.equal(clean.streak.current,32);assert.ok(clean.next.next>32);
});
test('development uses calendar gaps and trailing per-game means, not sums or interpolated unknowns',()=>{
 const a=rows('ties').slice(0,6);a.forEach((g,i)=>{g.played_on=i<3?'2026-09-0'+(i+1):'2026-11-0'+(i-2);g.started_at=g.played_on+'T18:00';g.fact.goals=2;g.fact.assists=0;});
 const d=calculatePerformance(a,scope).development;assert.equal(d.monthly[1].label,'2026-10');assert.equal(d.monthly[1].metrics.points,null);assert.equal(d.monthly[1].observed,0);assert.equal(d.rolling[3].metrics.goals,null);assert.equal(d.rolling[4].metrics.goals,2);
 a[3].fact.goals=null;const gap=calculatePerformance(a,scope).development;assert.equal(gap.rolling[4].metrics.goals,null);assert.equal(gap.monthly.at(-1).metrics.points,null);
});
test('goalie rates use recorded counts without evidence gates; unavailable numeric inputs stay null',()=>{
 const a=rows('goalie').slice(0,5);for(const g of a){g.fact.saves=10;g.fact.ga=1;g.fact.evidence.toiSeconds=1800;}
 a[0].fact.saves=100;a[0].fact.ga=0;const d=calculatePerformance(a,{...scope,role:'goalie'});
 assert.equal(d.form.windows[5].metrics.savePercentage,100*140/144);assert.equal(d.form.windows[5].metrics.gaa,4*3600/9000);assert.equal(d.form.windows[5].metrics.appearances,5);
 a[1].fact.saves=0;a[1].fact.ga=0;assert.equal(calculatePerformance(a,{...scope,role:'goalie'}).form.windows[5].metrics.savePercentage,100*130/133);
 a.forEach(g=>{g.fact.saves=0;g.fact.ga=0;});assert.equal(calculatePerformance(a,{...scope,role:'goalie'}).form.windows[5].metrics.savePercentage,null);
 a.forEach(g=>{g.fact.ga=null;});assert.equal(calculatePerformance(a,{...scope,role:'goalie'}).form.windows[5].metrics.shutouts,null);
 const missing=calculatePerformance(rows('goalie-unknown'),{...scope,role:'goalie'});assert.equal(missing.form.windows[5].metrics.appearances,5);assert.ok(missing.development.metrics.includes('savePercentage'));assert.ok(missing.milestones.items.some(m=>m.metric==='appearances'));assert.ok(missing.milestones.items.some(m=>m.metric==='shutouts'));assert.ok(missing.records.items.find(r=>r.id==='best-save-percentage').value!==null);
});
test('opponents are keyed by identity, not display name; unknown productivity and low samples disclosed',()=>{
 const a=rows('ties').slice(0,6);a.forEach((r,i)=>{r.fact.opponent='Same name';r.fact.opponentId=pid(i<3?400:401);r.fact.goals=1;r.fact.assists=0;});
 const d=calculatePerformance(a,scope);assert.equal(d.opponents.items.length,2);assert.ok(d.opponents.items.every(p=>p.qualifying===3&&p.value===1));a[0].fact.goals=null;
 const partial=calculatePerformance(a,scope).opponents.items.find(p=>p.opponentId===pid(400));assert.equal(partial.qualifying,2);assert.equal(partial.excluded,1);
 assert.ok(calculatePerformance(rows('insufficient'),scope).opponents.items.every(p=>p.qualifying<3));
});
test('shared scope preparation isolates teams/seasons/roles and never exposes raw private source fields',()=>{
 const a=rows('veteran');a[0].fact.email='PRIVATE-SENTINEL';a[0].fact.dateOfBirth='PRIVATE-DOB';a[0].fact.raw={secret:'PRIVATE-RAW'};
 const contexts=performanceContexts(a),career=contexts.find(c=>c.key===scopeKey(scope));assert.equal(career.projection.coverage.observed,97);
 const team=contexts.find(c=>c.key===scopeKey({...scope,teamId:pid(20)}));assert.equal(team.projection.coverage.observed,40);assert.ok(!JSON.stringify(contexts).includes('PRIVATE-'));
 assert.throws(()=>performanceContexts([...a,a[0]]),/Duplicate/);assert.throws(()=>performanceContexts(Array(20001).fill(a[0])),/bound/);
});
test('saved V1 configurations round trip; six new modules are explicit opt-ins with independent ordering',()=>{
 const input={widgetType:'player-profile',widgetInstanceId:'saved-v1',display:{mode:'compact'},playerSelection:{mode:'search'}};
 assert.deepEqual(normalizeWidget(input).modules,['overview','breakdown','rankings','games']);const full=normalizeWidget({...input,modules:playerModuleIds});assert.deepEqual(full.modules,playerModuleIds);assert.throws(()=>normalizeWidget({...input,modules:['form','form']}));
});
test('persistent modules, corrections, replay, policy revocation and encounter cursor boundaries use actual SQL',async()=>{
 const {pg,sql,repo}=await playerDatabase();try{
  const subset={...scenario('ties'),games:12};for(const r of fixtureFactRows(subset,id(1))){
   // Reuse canonical fixture helper for FK/triggers, then explicit test facts for this isolated rehearsal.
   await insertPlayerGame(pg,{game:Number.parseInt(r.game_id.slice(4,8),16),player:50});
  }
  const gameRows=(await pg.query('select game_id from games order by game_id')).rows;for(let i=0;i<gameRows.length;i++)await pg.query("update games set event_snapshot=jsonb_set(event_snapshot,'{acceptanceFixture}','true') where game_id=$1",[gameRows[i].game_id]);
  await repo.drain(id(1));await repo.updatePublication(id(1),id(50),{revision:0,public:true,portraitAllowed:false});
  let queries=[];const tracking={query:(t,v)=>{queries.push(t);return sql.query(t,v);}},service=createPlayerIntelligence({env:playerTestEnv,playerRepository:playerRepository({sql:tracking,env:playerTestEnv})}),q={playerId:id(50),ids:performanceModules.join(',')};
  const d=await service.modules('phm',q);assert.equal(Object.keys(d.modules).length,10);assert.ok(Buffer.byteLength(JSON.stringify(d))<60000);assert.equal(queries.length,2);assert.ok(!queries.some(q=>q.includes('from player_intelligence_facts')));
  const before=await repo.state(id(1),id(50));await pg.query('select player_intelligence_refresh_game($1)',[gameRows[0].game_id]);assert.equal((await repo.state(id(1),id(50))).generation,before.generation);
  await pg.query('update player_game_stats set goals=9 where game_id=$1',[gameRows[0].game_id]);await assert.rejects(service.modules('phm',q),e=>e.status===503);await repo.drain(id(1));assert.equal((await service.modules('phm',q)).modules.records.items.find(r=>r.id==='max-goals').value,9);
  await pg.query('update games set score_was_overridden=true where game_id=$1',[gameRows[0].game_id]);await repo.drain(id(1));const corrected=await service.modules('phm',{...q,window:20});assert.equal(corrected.modules.records.items.find(r=>r.id==='max-goals').value,2);assert.equal(corrected.modules.form.metrics.points,null);
  const encounters=await service.encounters('phm',{playerId:id(50),opponentId:id(21),limit:2});assert.equal(encounters.items.length,2);assert.ok(encounters.nextCursor);assert.ok(encounters.items.every(g=>g.reportUrl===null));
  await assert.rejects(service.encounters('phm',{playerId:id(50),opponentId:id(22),limit:2,cursor:encounters.nextCursor}),e=>e.status===409);await assert.rejects(service.modules('euchl',q),e=>e.status===404);
  await repo.updatePublication(id(1),id(50),{revision:1,public:false,portraitAllowed:false});await assert.rejects(service.modules('phm',q),e=>e.status===404);await assert.rejects(service.encounters('phm',{playerId:id(50),opponentId:id(21)}),e=>e.status===404);
 }finally{await pg.close();}
});
