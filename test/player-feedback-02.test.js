import test from 'node:test';
import assert from 'node:assert/strict';
import {rankingPresentation,renderPlayerRankings} from '../public/players/rankings.js';
import {rankingItems,createPlayerIntelligence} from '../src/app/player-intelligence.js';
import {officialPlayers} from '../public/widgets/statistics.js';
import {metricIcon,metricGlyph,metricLabel} from '../public/players/metric-ui.js';
import {renderAchievementBadge,badgeTier} from '../public/players/achievement-artwork.js';
import {playerDirectoryProfileURL} from '../public/players/player-url.js';
import {id,playerTestEnv} from '../scripts/player-test-support.mjs';
import {aggregatePlayerFacts} from '../src/domain/player-intelligence.js';

const source=[{PlayerId:id(50),TeamId:id(20),FirstName:'DEMO',LastName:'One',GP:2,G:2,A:1,P:3,Stars:0},{PlayerId:id(50),TeamId:id(22),FirstName:'DEMO',LastName:'One',GP:1,G:1,A:1,P:2,Stars:0},{PlayerId:id(55),TeamId:id(20),FirstName:'DEMO',LastName:'Peer',GP:3,G:3,A:2,P:5,Stars:0}];
test('prepared metric count ranks reconcile transfers, exact populations, ties and team scope',()=>{
 const people=officialPlayers(source),league=rankingItems(people,'skater'),team=rankingItems(people.filter(p=>p.teamId===id(20)),'skater',id(20));
 for(const metric of ['appearances','goals','assists','points']){const row=league.find(r=>r.playerId===id(50)&&r.metric===metric);assert.equal(row.population,2);assert.equal(row.rank,1);assert.equal(row.basis,'official-person-totals');}
 assert.equal(league.find(r=>r.playerId===id(50)&&r.metric==='assists').value,2);
 assert.equal(team.find(r=>r.playerId===id(50)&&r.metric==='points').rank,2);
 assert.ok(league.filter(r=>r.metric==='stars').every(r=>r.population===3));
 const view=rankingPresentation({items:league.filter(r=>r.playerId===id(50))});assert.equal(view.cards.length,4);assert.equal(view.details.filter(r=>r.metric==='stars').length,2);
 const unknown=rankingItems(people.map(p=>p.id===id(50)?{...p,assists:null}:p),'skater');assert.ok(!unknown.some(r=>r.playerId===id(50)&&r.metric==='assists'));assert.equal(unknown.find(r=>r.metric==='assists').population,1);
});
test('zero, ambiguous multi-team and unknown denominator ranks stay out of headline cards',()=>{
 const row={metric:'stars',rank:565,population:1668,value:0,teamId:id(20),basis:'official-player-team'},data={state:'known',asOf:'2026-12-04T15:00:00Z',items:[row,{...row,teamId:id(22)}]};
 assert.equal(rankingPresentation(data).cards.length,0);assert.equal(rankingPresentation(data).details.length,2);
 assert.equal(rankingPresentation({items:[{...row,value:3,population:null}]}).details.length,0);
 const html=renderPlayerRankings(data,{lang:'en'});assert.ok(html.includes('Other rankings and teams'));assert.ok(html.includes('#565 / 1668'));assert.ok(!html.includes('class="pr-card"'));
 assert.equal(rankingPresentation({items:[{...row,value:3,contextTeamId:id(20)}]}).details.length,0);
});
test('metric localization and trusted vector symbols stay separate from frame tier and live value',()=>{
 assert.equal(metricGlyph('points','en'),'PT');assert.equal(metricGlyph('points','cs'),'B');assert.equal(metricGlyph('saves','cs'),'ZÁK');assert.equal(metricGlyph('appearances','cs'),'Z');assert.ok(metricLabel('wins','cs').includes('týmu'));
 assert.ok(metricIcon('hat_trick').includes('<svg'));assert.equal(metricIcon('<script>'),'');
 for(const tier of ['bronze','silver','gold','diamond','legend']){const html=renderAchievementBadge({metric:'goals',attained:10000,tier,lang:'en'});assert.ok(html.includes('/frame-'+tier+'.svg'));assert.ok(html.includes('data-digits="5"'));assert.ok(html.includes('--ab-metric:#62D59A'));}
 assert.equal(badgeTier(100),'gold');assert.equal(badgeTier(200),'platinum');
 assert.ok(renderAchievementBadge({metric:'gaa',attained:1.5,lang:'cs'}).includes('1,5'));assert.throws(()=>renderAchievementBadge({metric:'points',attained:1.5}));
 assert.equal(metricGlyph('savePercentage','en'),'SV%');assert.equal(metricLabel('gaa','en'),'Official goals-against average');
 assert.ok(renderAchievementBadge({metric:'goals',attained:5,state:'unavailable'}).includes('>—</span>'));
 assert.ok(renderAchievementBadge({family:'allstars'}).includes('data-semantic="all_stars"'));assert.ok(renderAchievementBadge({family:'awards'}).includes('ab-prestige'));
});
test('directory URLs preserve selected scope without inheriting keys, invalid literals or arbitrary return URLs',()=>{
 const url=playerDirectoryProfileURL('phm',id(50),{lang:'en',role:'goalie',scope:{seasonId:id(10),teamId:undefined,competitionId:id(11),secret:'NO',ownerKey:'NO'},secret:'NO',returnTo:'https://evil.example'});
 assert.ok(url.includes('seasonId='+id(10)));assert.ok(url.includes('role=goalie'));assert.ok(!/NO|undefined|secret|evil/.test(url));
});
test('existing native server serves new modules and reviewed artwork with correct media types',async()=>{
 const {server}=await import('../src/server.js');await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{const base='http://127.0.0.1:'+server.address().port;for(const [path,type] of [['metric-ui.js','text/javascript'],['rankings.js','text/javascript'],['rankings.css','text/css'],['player-url.js','text/javascript'],['artwork/frame-legend.svg','image/svg+xml'],['artwork/prestige-all-stars.svg','image/svg+xml'],['artwork/hall-background.webp','image/webp']]){const r=await fetch(base+'/players/'+path);assert.equal(r.status,200,path);assert.ok(r.headers.get('content-type').startsWith(type),path);assert.match(r.headers.get('content-security-policy'),/frame-ancestors \*/);}
 }finally{await new Promise(resolve=>server.close(resolve));}
});
