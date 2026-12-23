import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {canonicalGoalieEvidence,verifiedGoalieFact,resolveDefaultGoalieEvents} from '../src/domain/player-goalie-evidence.js';
import {sourcePlayerEvidence,sourceLineupGoalieRole} from '../src/domain/player-source-evidence.js';
import {refreshPlayerGameEvidence} from '../src/app/player-source-sync.js';
import {aggregatePlayerFacts,playerOverview} from '../src/domain/player-intelligence.js';
import {calculatePerformance} from '../src/domain/player-performance.js';
import {prepareAchievements} from '../src/domain/player-achievements.js';
import {calculateHockey} from '../src/domain/player-hockey.js';
import {reviewedVenue} from '../src/domain/venue-registry.js';
import {playerDatabase,insertPlayerGame,id} from '../scripts/player-test-support.mjs';
const game={homeTeamId:id(20),awayTeamId:id(21),homeScore:2,awayScore:0};
const roster=[{id:id(50),teamId:id(20),isGoalie:true}];
const snapshot=()=>({collections:{goals:true,saves:true,penalties:true},goalieRosterVerified:true,scoreWasOverridden:false,events:[{id:'g1',type:'goal',teamId:id(20),allowedBy:{id:id(90)}},{id:'g2',type:'goal',teamId:id(20),allowedBy:{id:id(90)}},{id:'s1',type:'save',teamId:id(20),player:{id:id(50)}},{id:'s2',type:'save',teamId:id(20),player:{id:id(50)}},{id:'p1',type:'penalty',teamId:id(20),player:{id:id(50)},penaltyMinutes:1.75}]});
test('unique lineup keeper receives only unassigned events on the defending side',()=>{
 const g={...game,awayScore:1},s={events:[{id:'save',type:'save',teamId:id(20),player:{id:null}},{id:'ga',type:'goal',teamId:id(21),allowedBy:{id:null}},{id:'explicit',type:'save',teamId:id(20),player:{id:id(51)}},{id:'opponent',type:'save',teamId:id(21),player:{id:null}}]};
 const resolved=resolveDefaultGoalieEvents(g,s,roster);assert.equal(resolved.events[0].player.id,id(50));assert.equal(resolved.events[1].allowedBy.id,id(50));assert.equal(resolved.events[2].player.id,id(51));assert.equal(resolved.events[3].player.id,null);assert.equal(s.events[0].player.id,null);assert.deepEqual(resolveDefaultGoalieEvents(g,resolved,roster),resolved);
 const ambiguous=resolveDefaultGoalieEvents(g,s,[...roster,{id:id(51),teamId:id(20),isGoalie:true}]);assert.equal(ambiguous.events[0].player.id,null);
 const corrected=resolveDefaultGoalieEvents(g,resolved,[{id:id(52),teamId:id(20),isGoalie:true}]);assert.equal(corrected.events[0].player.id,id(52));assert.equal(corrected.events[2].player.id,id(51));
 const revoked=resolveDefaultGoalieEvents(g,resolved,[]);assert.equal(revoked.events[0].player.id,null);assert.equal(revoked.events[2].player.id,id(51));
});
test('recorded profiles count both lineup keepers while strict event evidence stays separate',()=>{
 const r=[...roster,{id:id(51),teamId:id(20),isGoalie:true}],s=snapshot(),e=canonicalGoalieEvidence(game,s,r);assert.equal(e[id(51)].appearanceKnown,true);assert.equal(e[id(51)].appearanceVerified,false);assert.equal(e[id(51)].winVerified,false);assert.equal(e[id(51)].shutoutVerified,false);
 const row={game_id:id(100),player_id:id(50),team_id:id(20),role:'goalie',played_on:'2026-10-10',fact:{result:'WIN',saves:2,ga:0,pim:0,evidence:{source:'verified-source',...e[id(50)],pim:0}}};
 const bench={...row,game_id:id(101),played_on:'2026-10-11',fact:{...row.fact,evidence:{source:'verified-source',...e[id(51)]}}};const p=calculatePerformance([row,bench],{role:'goalie'});assert.equal(p.coverage.benchExcluded,0);assert.equal(p.form.windows[5].metrics.wins,2);assert.equal(p.form.windows[5].metrics.appearances,2);
 const noSaves={...s,events:s.events.filter(x=>x.type!=='save')};const zero=canonicalGoalieEvidence(game,noSaves,roster)[id(50)];assert.equal(zero.appearanceVerified,false);assert.equal(zero.shutoutVerified,false);
});
test('canonical goalie appearance requires a positive named sporting event; roster and penalty alone do not count',()=>{
 const s=snapshot();assert.equal(canonicalGoalieEvidence(game,s,roster)[id(50)].appearanceVerified,true);
 s.events=s.events.filter(e=>e.type==='penalty');const e=canonicalGoalieEvidence(game,s,roster)[id(50)];assert.equal(e.appearanceVerified,false);assert.equal(e.pim,1.75);assert.equal(e.winVerified,false);assert.equal(e.shutoutVerified,false);
 assert.equal(canonicalGoalieEvidence(game,{...s,events:null},roster)[id(50)].pim,null);
});
test('multiple goalies keep individual shots; neither inherits the team win or shutout',()=>{
 const s=snapshot(),r=[...roster,{id:id(51),teamId:id(20),isGoalie:true}];s.events.push({id:'s3',type:'save',teamId:id(20),player:{id:id(51)}});
 const e=canonicalGoalieEvidence(game,s,r);assert.equal(e[id(50)].attributedSaves,2);assert.equal(e[id(51)].attributedSaves,1);
 for(const p of r){assert.equal(e[p.id].appearanceVerified,true);assert.equal(e[p.id].shotsVerified,true);assert.equal(e[p.id].winVerified,false);assert.equal(e[p.id].shutoutVerified,false);}
 s.events.push({id:'s4',type:'save',teamId:id(20),player:{id:null}});assert.equal(canonicalGoalieEvidence(game,s,r)[id(50)].shotsVerified,false);
});
test('single goalie proof reconciles final conceded score; missing attribution and override fail closed',()=>{
 const s=snapshot();const e=canonicalGoalieEvidence(game,s,roster)[id(50)];assert.equal(e.shotsVerified,true);assert.equal(e.winVerified,true);assert.equal(e.shutoutVerified,true);assert.equal(e.timeOnIceVerified,false);
 assert.equal(canonicalGoalieEvidence({...game,awayScore:1},s,roster)[id(50)].shotsVerified,false);
 s.scoreWasOverridden=true;assert.equal(canonicalGoalieEvidence(game,s,roster)[id(50)].winVerified,false);
 s.events.push({...s.events[0],player:{id:id(51)}});assert.equal(canonicalGoalieEvidence(game,s,roster)[id(50)].appearanceVerified,false);
});
test('a report-only roster cannot certify sole goalie; identity-bound HMS lineups retain a backup keeper',()=>{
 assert.equal(sourceLineupGoalieRole({ListPosition:{short:'O',isGoalie:null}}),false);assert.equal(sourceLineupGoalieRole({ListPosition:{short:'Ú',isGoalie:null}}),false);assert.equal(sourceLineupGoalieRole({ListPosition:{short:'G',isGoalie:null}}),true);assert.equal(sourceLineupGoalieRole({ListPosition:{short:'G',isGoalie:false}}),null);assert.equal(sourceLineupGoalieRole({ListPosition:null}),null);
 const s=snapshot();delete s.goalieRosterVerified;assert.equal(canonicalGoalieEvidence(game,s,roster)[id(50)].shutoutVerified,false);
 const raw={status:'FINISHED',startDate:'2026-10-10',HomeTeam:{teamId:id(20)},AwayTeam:{teamId:id(21)},HomeTeamGoals:2,AwayTeamGoals:0,GameStars:[],Lineups:[50,51].map(n=>({Player:{playerId:id(n)},teamId:id(20),ListPosition:{isGoalie:true}}))};
 const metadata=sourcePlayerEvidence({...game,playedOn:'2026-10-10'},raw,roster);assert.equal(metadata.goalieRosterVerified,true);assert.equal(metadata.goalies.length,2);
 const proof=canonicalGoalieEvidence(game,{...s,goalieRosterVerified:true},metadata.goalies)[id(50)];assert.equal(proof.appearanceVerified,true);assert.equal(proof.winVerified,true);assert.equal(proof.shutoutVerified,true);
 raw.Lineups[1].ListPosition=null;assert.equal(sourcePlayerEvidence({...game,playedOn:'2026-10-10'},raw,roster).goalieRosterVerified,true);
});
test('bounded metadata correction revokes old goalie proof when the source lineup no longer supports it',async()=>{
 const s={...snapshot(),roster,playerEvidence:{[id(50)]:{appearanceVerified:true,shotsVerified:true,winVerified:true,shutoutVerified:true,pimVerified:true,pim:0}}};let saved;
 const sql={query:async(text,values)=>{if(text.startsWith('select game_id'))return [{game_id:id(100),played_on:'2026-10-10',home_team_id:id(20),away_team_id:id(21),home_score:2,away_score:0,event_snapshot:s}];if(text.startsWith('update games')){saved=JSON.parse(values[3]);return [{game_id:id(100)}];}return [];}};
 await refreshPlayerGameEvidence({id:id(1)},{seasonId:id(10),gameIds:[id(100)]},{sql,repository:{saveMetadata:async()=>{}},fetchPublicGameMetadata:async()=>({status:'FINISHED',startDate:'2026-10-10',HomeTeam:{teamId:id(20)},AwayTeam:{teamId:id(21)},HomeTeamGoals:2,AwayTeamGoals:0,Lineups:[],GameStars:[]})});
 assert.equal(saved.playerEvidence[id(50)].appearanceVerified,false);assert.equal(saved.playerEvidence[id(50)].winVerified,false);assert.equal(saved.playerEvidence[id(50)].shutoutVerified,false);assert.equal(saved.playerEvidence[id(50)].pim,null);
});
test('bounded correction recovers an omitted flagged keeper through actual unassigned saves',async()=>{
 const s={...snapshot(),roster:[],playerEvidence:{}};s.events=s.events.map(e=>e.type==='save'?{...e,player:{id:null}}:e);let saved;
 const sql={query:async(text,values)=>{if(text.startsWith('select game_id'))return [{game_id:id(100),played_on:'2026-10-10',home_team_id:id(20),away_team_id:id(21),home_score:2,away_score:0,event_snapshot:s}];if(text.startsWith('update games')){saved=JSON.parse(values[3]);return [{game_id:id(100)}];}return [];}};
 const result=await refreshPlayerGameEvidence({id:id(1)},{seasonId:id(10),gameIds:[id(100)]},{sql,repository:{saveMetadata:async()=>{}},fetchPublicGameMetadata:async()=>({status:'FINISHED',startDate:'2026-10-10',HomeTeam:{teamId:id(20)},AwayTeam:{teamId:id(21)},HomeTeamGoals:2,AwayTeamGoals:0,HomeTeamSaves:2,Lineups:[{Player:{playerId:id(50)},teamId:id(20),ListPosition:{isGoalie:true}}],GameStars:[{playerId:id(50),teamId:id(20)}]})});
 assert.equal(result.rosterAdded,1);assert.equal(saved.roster[0].id,id(50));assert.equal(saved.playerEvidence[id(50)].attributedSaves,2);assert.equal(saved.playerEvidence[id(50)].appearanceVerified,true);assert.equal(saved.playerEvidence[id(50)].stars,1);
});
test('goalie penalties distinguish known zero, unknown duration and missing collection',()=>{
 const s=snapshot();s.events=s.events.filter(e=>e.type==='save');assert.equal(canonicalGoalieEvidence(game,s,roster)[id(50)].pim,0);
 s.events.push({id:'p2',type:'penalty',teamId:id(20),player:{id:id(50)},penaltyMinutes:null});assert.equal(canonicalGoalieEvidence(game,s,roster)[id(50)].pim,null);
 s.collections.penalties=false;assert.equal(canonicalGoalieEvidence(game,s,roster)[id(50)].pimVerified,false);
});
test('complete attributed goals prove zero GA but incomplete saves withhold solo shutout',()=>{
 const s=snapshot();s.events.push({id:'unassigned-save',type:'save',teamId:id(20),player:{id:null}});const e=canonicalGoalieEvidence(game,s,roster)[id(50)];assert.equal(e.appearanceVerified,true);assert.equal(e.shotsVerified,false);assert.equal(e.gaVerified,true);assert.equal(e.attributedGA,0);assert.equal(e.shutoutVerified,false);
 const f=verifiedGoalieFact({saves:2,ga:0,pim:1.75,evidence:{source:'verified-source',...e}});assert.equal(f.saves,null);assert.equal(f.ga,0);
});
test('one shared goalie fact reconciles overview, milestones, form, Fair Play and Trophy Room',()=>{
 const e={source:'verified-source',...canonicalGoalieEvidence(game,snapshot(),roster)[id(50)],starsVerified:true,stars:1};
 const row={organization_id:id(1),game_id:id(100),player_id:id(50),team_id:id(20),role:'goalie',competition_id:id(11),season_id:id(10),group_id:id(30),phase_id:id(40),played_on:'2026-10-10',fact:{name:'Synthetic goalie',saves:2,ga:0,pim:1.75,result:'WIN',season:'2026/27',evidence:e}};
 const overview=playerOverview(aggregatePlayerFacts([row]).buckets,'goalie'),perf=calculatePerformance([row],{role:'goalie'}),ach=prepareAchievements([row]).projections.find(p=>p.projection.scope.range==='career'&&!p.projection.scope.teamId&&!p.projection.scope.competitionId).projection;
 assert.equal(overview.pim.value,1.75);assert.equal(overview.verifiedAppearances.value,1);assert.equal(overview.wins.value,1);assert.equal(overview.shutouts.value,1);assert.equal(overview.savePercentage.value,100);
 assert.deepEqual(Object.fromEntries(perf.milestones.items.map(m=>[m.metric,m.value])),{appearances:1,wins:1,saves:2,shutouts:1,stars:1});
 assert.equal(perf.form.windows[5].metrics.wins,1);assert.equal(perf['fair-play'].clean,0);assert.equal(perf['fair-play'].pim,1.75);
 assert.equal(ach.families.find(f=>f.id==='shutouts').value,1);assert.equal(ach.families.find(f=>f.id==='saves').value,2);
 const zero={...row,fact:{...row.fact,pim:0}};const gap={...row,game_id:id(101),fact:{...row.fact,pim:null}};assert.equal(calculatePerformance([zero,gap],{role:'goalie'})['fair-play'].streak.current,0);
});
test('additive migration projects goalie PIM from verified evidence without a history update',async()=>{
 const {pg}=await playerDatabase();try{const migration=await readFile(new URL('../db/migrations/015_player_goalie_evidence.sql',import.meta.url),'utf8');assert.doesNotMatch(migration,/update player_intelligence_state/i);await pg.exec(migration);await insertPlayerGame(pg,{goalie:true});
 const s={...snapshot(),roster,playerEvidenceSource:'verified-source',playerEvidence:{[id(50)]:canonicalGoalieEvidence(game,snapshot(),roster)[id(50)]}};
 await pg.query('update games set event_snapshot=$2::jsonb where game_id=$1',[id(100),JSON.stringify(s)]);await pg.query('select player_intelligence_refresh_game($1)',[id(100)]);
 const f=(await pg.query('select fact from player_intelligence_facts where player_id=$1',[id(50)])).rows[0].fact;assert.equal(f.pim,1.75);
 s.playerEvidence[id(50)].pimVerified=false;await pg.query('update games set event_snapshot=$2::jsonb where game_id=$1',[id(100),JSON.stringify(s)]);await pg.query('select player_intelligence_refresh_game($1)',[id(100)]);assert.equal((await pg.query('select fact from player_intelligence_facts where player_id=$1',[id(50)])).rows[0].fact.pim,null);
 const recovered='abcdefab-1111-4111-8111-111111111151';s.roster=[...roster,{id:recovered.toUpperCase(),teamId:id(20),isGoalie:true,name:'Synthetic reserve'}];await pg.query('update games set event_snapshot=$2::jsonb where game_id=$1',[id(100),JSON.stringify(s)]);await pg.query('select player_intelligence_refresh_game($1)',[id(100)]);assert.equal((await pg.query("select count(*) n from player_intelligence_facts where player_id=$1 and role='goalie'",[recovered])).rows[0].n,1);
 }finally{await pg.close();}
});
test('historical Skoda Icerink and both sheets share one tenant-bound physical site',()=>{
 const org='bb669217-41eb-4162-8040-a73f49a43570',ids=['5bab0348-a627-4ea0-8991-871a64579ebd','8f636684-2091-4209-ba3b-23e9134fbf38','998a0030-f269-11ee-b268-1550f879878d'];assert.deepEqual(ids.map(v=>reviewedVenue(org,v).siteId),Array(3).fill('phm-icerink'));assert.equal(reviewedVenue(org,ids[0]).surface,undefined);assert.equal(reviewedVenue(org,ids[1]).surface,'Yellow');assert.equal(reviewedVenue(id(2),ids[0]),null);
});
test('both goalie maps accept only this keeper and the owned opponent; physical-site counts share the registry',()=>{
 const row={organization_id:'bb669217-41eb-4162-8040-a73f49a43570',game_id:id(100),player_id:id(50),team_id:id(20),role:'goalie',competition_id:id(11),season_id:id(10),played_on:'2026-10-10',venue_id:'5bab0348-a627-4ea0-8991-871a64579ebd',venue_name:'Škoda ICERINK',fact:{opponentId:id(21),ga:1,evidence:{source:'verified-source',appearanceVerified:true}},event_snapshot:{collections:{goals:true},events:[{id:'one',type:'goal',teamId:id(21),allowedBy:{id:id(50)},details:{shotZone:{code:'left-circle'},netZone:{code:'five-hole'}}},{id:'other',type:'goal',teamId:id(21),allowedBy:{id:id(51)},details:{shotZone:{code:'right-circle'}}},{id:'foreign',type:'goal',teamId:id(99),allowedBy:{id:id(50)},details:{shotZone:{code:'right-circle'}}}]}};
 const hockey=calculateHockey([row],{role:'goalie'});assert.equal(hockey['scoring-dna'].filters.ALL.events,1);assert.equal(hockey['scoring-dna'].filters.ALL.counts['left-circle'],1);assert.equal(hockey['goal-target'].filters.ALL.counts['five-hole'],1);
 const second={...row,game_id:id(101),venue_id:'8f636684-2091-4209-ba3b-23e9134fbf38',venue_name:'ICERINK (Yellow)'};const world=calculateHockey([row,second],{role:'goalie'})['hockey-world'];assert.equal(world.items.length,2);assert.equal(world.sites.length,1);assert.equal(world.distinctSites,1);assert.equal(world.sites[0].observed,2);
 const ach=prepareAchievements([row,second]).projections.find(p=>Object.keys(p.projection.scope).length===2).projection;assert.equal(ach.families.find(f=>f.id==='arenas').value,1);assert.equal(row.venue_name,'Škoda ICERINK');
});
test('unassigned goalie goals cannot masquerade as an available zero-goal map',()=>{
 const row={game_id:id(100),player_id:id(50),team_id:id(20),role:'goalie',fact:{ga:0,evidence:{source:'verified-source',appearanceVerified:true}},event_snapshot:{collections:{goals:true},events:[{id:'unknown',type:'goal',teamId:id(21),allowedBy:{id:null}}]}};
 const unknown=calculateHockey([row],{role:'goalie'});assert.equal(unknown['scoring-dna'].available,false);assert.equal(unknown['scoring-dna'].coverage.canonicalGoals,null);assert.equal(unknown['goal-target'].available,false);
 const zero={...row,fact:{ga:0,evidence:{...row.fact.evidence,gaVerified:true}},event_snapshot:{collections:{goals:true},events:[]}};assert.equal(calculateHockey([zero],{role:'goalie'})['goal-target'].available,true);
});
