import test from 'node:test';import assert from 'node:assert/strict';
import {calculatePerformance} from '../src/domain/player-performance.js';
import {calculateHockey} from '../src/domain/player-hockey.js';
import {venueRegistry,reviewedVenue} from '../src/domain/venue-registry.js';
import {developmentChart} from '../public/players/chart.js';
import {venueMap} from '../public/players/venue-map.js';
import {fixtureFactRows,performanceScenarios} from '../scripts/player-performance-fixtures.mjs';
import {createPlayerIntelligence} from '../src/app/player-intelligence.js';
import {aggregatePlayerFacts} from '../src/domain/player-intelligence.js';
import {id,playerTestEnv,playerDatabase,insertPlayerGame} from '../scripts/player-test-support.mjs';
const scope={range:'career',role:'skater'},rows=()=>fixtureFactRows(performanceScenarios.find(p=>p.key==='veteran'),id(1));
test('cumulative preparation carries all prefixes beyond the display bound and preserves unknowns/calendar gaps',()=>{
 const a=rows().slice(0,65).map((r,i)=>({...r,played_on:new Date(Date.UTC(2020,0+i,1)).toISOString().slice(0,10),started_at:new Date(Date.UTC(2020,0+i,1)).toISOString(),fact:{...r.fact,goals:2,assists:1}}));
 const d=calculatePerformance(a,scope).development;assert.equal(d.cumulative.length,60);assert.equal(d.cumulative[0].metrics.goals,12);assert.equal(d.cumulative.at(-1).metrics.points,195);assert.equal(d.accumulationStart,'2020-01-01');assert.equal(d.cumulative[0].metrics.ppg,null);assert.equal(d.rolling.at(-1).metrics.goalsPerGame,2);
 a[0].fact.goals=null;assert.equal(calculatePerformance(a,scope).development.cumulative.at(-1).metrics.goals,null);
 const b=rows().slice(0,2);b[0].played_on='2026-01-01';b[0].started_at='2026-01-01';b[1].played_on='2026-03-01';b[1].started_at='2026-03-01';const gap=calculatePerformance(b,scope).development.cumulative[1];assert.equal(gap.observed,0);assert.equal(gap.metrics.goals,null);
});
test('count charts use integer ticks and exact values; rates and cumulative stay lines with null gaps',()=>{
 const a=[{label:'2026-09',value:1},{label:'2026-10',value:null},{label:'2026-11',value:3}];
 const bar=developmentChart(a,{period:'monthly',metric:'goals'});assert.match(bar,/data-chart-type="bar"/);assert.match(bar,/>Zář|>zář/);assert.doesNotMatch(bar,/>0,75</);assert.equal((bar.match(/<rect /g)??[]).length,2);
 const line=developmentChart(a,{period:'cumulative',metric:'goals'});assert.match(line,/data-chart-type="line"/);assert.equal((line.match(/M[\d.]+ /g)??[]).length,2);assert.match(developmentChart(a,{period:'seasons',metric:'ppg'}),/data-chart-type="line"/);
});
test('verified registry is tenant and ID bound; physical Red/Yellow site aggregates without losing surface evidence',()=>{
 const site=venueRegistry[0],a=rows().slice(0,2).map((r,i)=>({...r,organization_id:site.organizationId,venue_id:site.venues[i].venueId,venue_name:'ICERINK '+site.venues[i].surface}));
 const world=calculateHockey(a,scope)['hockey-world'];assert.equal(world.distinctVenues,2);assert.equal(world.distinctSites,1);assert.equal(world.sites[0].observed,2);assert.equal(world.sites[0].surfaces.length,2);assert.equal(world.sites[0].points,a.reduce((n,r)=>n+r.fact.goals+r.fact.assists,0));assert.equal(world.mappedVenues,2);
 assert.equal(reviewedVenue(id(2),site.venues[0].venueId),null);a[1].organization_id=id(2);const mixed=calculateHockey(a,scope)['hockey-world'];assert.equal(mixed.mappedVenues,1);assert.equal(mixed.items.find(v=>v.venueId===site.venues[1].venueId).coordinates,null);
 const map=venueMap(world.sites);assert.equal((map.match(/class="ph-map-tile"/g)??[]).length,9);assert.equal((map.match(/class="ph-map-marker"/g)??[]).length,1);assert.match(map,/OpenStreetMap contributors/);assert.match(map,/referrerpolicy="strict-origin-when-cross-origin"/);assert.equal(venueMap(mixed.items.filter(v=>!v.coordinates)),'');
});
test('adaptive opponent threshold exposes useful small samples with disjoint best/worst; explicit minimum remains respected',async()=>{
 const a=rows().slice(0,6);a.forEach((r,i)=>{r.fact.opponentId=id(100+i);r.fact.goals=i;r.fact.assists=0;});const cache=calculatePerformance(a,scope),cube=aggregatePlayerFacts(a),repository={state:async()=>({public:true,generation:1,cached_generation:1,policy_revision:1,projection:cube}),modules:async()=>cache};
 const service=createPlayerIntelligence({env:playerTestEnv,playerRepository:repository});const d=(await service.modules('phm',{playerId:id(50),ids:'opponents'})).modules.opponents;assert.equal(d.minimumGames,1);assert.equal(d.smallSample,true);assert.equal(d.favourites.length,3);assert.equal(d.toughest.length,3);assert.ok(d.favourites.every(p=>!d.toughest.some(q=>q.opponentId===p.opponentId)));
 assert.equal((await service.modules('phm',{playerId:id(50),ids:'opponents',minimumGames:3})).modules.opponents.favourites.length,0);
});
test('only server-authorized owner reads may show an existing canonical portrait without changing publication grants',async()=>{
 const photo='https://prod-hms-wootera.s3.eu-central-1.amazonaws.com/player-test.png',a=rows();a.forEach(r=>r.fact.portraitUrl=photo);const state={public:true,portrait_allowed:false,generation:1,cached_generation:1,policy_revision:1,projection:aggregatePlayerFacts(a)},service=createPlayerIntelligence({env:{...playerTestEnv,HMS_PLAYER_ACCESS_MODE:'owner'},playerRepository:{state:async()=>state}});
 assert.equal((await service.profile('phm',{playerId:id(50),owner:true},{preview:true})).identity.portraitUrl,null);
 assert.equal((await service.profile('phm',{playerId:id(50)},{preview:true,owner:true})).identity.portraitUrl,photo);assert.equal(state.portrait_allowed,false);assert.equal((await service.profile('phm',{playerId:id(50)},{owner:true})).identity.portraitUrl,null);
});
test('explicit bounded preparation upgrades an old model without canonical corrections and skips unchanged module writes',async()=>{
 const {pg,sql,repo}=await playerDatabase();try{await insertPlayerGame(pg);await repo.bootstrap(id(1));await repo.drain(id(1));
 await sql.query('update player_intelligence_modules set model_version=$2 where player_id=$1::uuid',[id(50),'old-model']);
 const upgrade=await repo.drain(id(1),{playerIds:[id(50)]});assert.equal(upgrade.processed,1);assert.equal(upgrade.saved,1);assert.deepEqual(upgrade.failures,[]);assert.equal((await repo.drain(id(1),{playerIds:[id(50)]})).processed,0);
 const state=await repo.state(id(1),id(50)),modules=await sql.query('select scope_key,projection from player_intelligence_modules where player_id=$1::uuid',[id(50)]);assert.equal((await repo.saveModules(id(1),id(50),state.generation,modules.map(m=>({key:m.scope_key,projection:m.projection})))).length,0);
 }finally{await pg.close();}
});
