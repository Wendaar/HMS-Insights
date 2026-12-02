import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {calculateHockey,hockeyModules} from '../src/domain/player-hockey.js';
import {hockeyFixtureRows,hockeyScenarios,hockeyId,seedHockeyFixtures} from '../scripts/player-hockey-fixtures.mjs';
import {playerDatabase,playerTestEnv,id} from '../scripts/player-test-support.mjs';
import {createPlayerIntelligence} from '../src/app/player-intelligence.js';
import {zoneBubble} from '../public/players/hockey.js';
import {demoVenueMetadata} from '../scripts/player-hockey-venue-fixtures.mjs';
const calc=(n,role='skater')=>calculateHockey(hockeyFixtureRows(hockeyScenarios[n-1]).filter(r=>r.role===role),{role});
test('categorical bubbles use count-proportional areas; venue branding cannot infer a location',()=>{
 assert.equal(zoneBubble(4,16,30),15);assert.equal(zoneBubble(16,16,30),30);assert.equal(zoneBubble(0,0,30),4);
 const rows=hockeyFixtureRows(hockeyScenarios[0]).slice(0,1);rows[0].venue_logo_url='https://prod-hms-wootera.s3.eu-central-1.amazonaws.com/test-venue.png';rows[0].venue_name='Ambiguous location, Prague';
 let v=calculateHockey(rows,{role:'skater'})['hockey-world'].items[0];assert.equal(v.logoUrl,'https://prod-hms-wootera.s3.eu-central-1.amazonaws.com/test-venue.png');assert.equal(v.locationState,'unmapped');assert.equal(v.coordinates,null);
 rows[0].venue_logo_url='javascript:alert(1)';v=calculateHockey(rows,{role:'skater'})['hockey-world'].items[0];assert.equal(v.logoUrl,null);
});
test('only reviewed synthetic venue IDs and explicit official coordinate proof enter mapped coverage',()=>{
 const rows=hockeyFixtureRows(hockeyScenarios[0]);for(const r of rows)r.event_snapshot.reviewedVenue=demoVenueMetadata.find(m=>m.venueId===r.venue_id);
 const d=calculateHockey(rows,{role:'skater'})['hockey-world'];assert.equal(d.mappedVenues,2);assert.equal(d.unmappedVenues,3);assert.equal(d.knownCities,1);assert.equal(d.knownCityVenues,4);assert.deepEqual(d.items[0].coordinates,demoVenueMetadata[0].coordinates);
 rows[0].event_snapshot.acceptanceFixture=false;assert.equal(calculateHockey(rows.slice(0,1),{role:'skater'})['hockey-world'].mappedVenues,0);
 rows[0].event_snapshot.acceptanceFixture=true;rows[0].event_snapshot.reviewedVenue={...demoVenueMetadata[0],venueId:hockeyId(101)};assert.equal(calculateHockey(rows.slice(0,1),{role:'skater'})['hockey-world'].mappedVenues,0);
 rows[0].event_snapshot.reviewedVenue={...demoVenueMetadata[0],coordinatesVerified:false};assert.equal(calculateHockey(rows.slice(0,1),{role:'skater'})['hockey-world'].mappedVenues,0);
});
test('canonical 128-game fixture independently reconciles venue games, situations and both zone denominators',()=>{
 const d=calc(1),w=d['hockey-world'],s=d['special-teams'];assert.equal(w.observed,128);assert.deepEqual(w.items.map(v=>v.observed),[48,35,21,14,10]);assert.equal(w.items.reduce((n,v)=>n+v.goals,0),79);assert.deepEqual(s.counts,{EV:51,PP:19,SH:4,OTHER:2,UNKNOWN:3});assert.equal(s.total,79);assert.equal(w.knownCities,null);assert.equal(w.mappedVenues,0);
 for(const module of ['scoring-dna','goal-target'])for(const [sit,b]of Object.entries(d[module].filters)){assert.equal(Object.values(b.counts).reduce((a,b)=>a+b,0),b.classified);assert.equal(b.classified+b.unknown,b.events);assert.equal(b.events,sit==='ALL'?79:s.counts[sit]);}
 assert.equal(d['scoring-dna'].filters.ALL.unknown,5);assert.equal(d['goal-target'].filters.ALL.unknown,5);
});
test('unknown collection, known zero, explicit goalie attribution, and role scopes remain distinct',()=>{
 assert.equal(calc(2)['scoring-dna'].available,false);assert.equal(calc(3)['scoring-dna'].available,true);assert.equal(calc(3)['special-teams'].total,0);
 assert.equal(calc(4,'goalie')['special-teams'].total,4);assert.equal(calc(5,'goalie')['scoring-dna'].available,false);assert.equal(calc(5,'goalie')['hockey-world'].items[0].saves,null);assert.equal(calc(6,'goalie')['hockey-world'].observed,4);
});
test('event IDs deduplicate, conflicts fail closed, team attribution and score mismatches are explicit',()=>{
 const rows=hockeyFixtureRows(hockeyScenarios[0]).slice(0,1),event=rows[0].event_snapshot.events[0];rows[0].event_snapshot.events.push(structuredClone(event));let d=calculateHockey(rows,{role:'skater'});assert.equal(d['special-teams'].total,1);
 rows[0].fact.goals=3;d=calculateHockey(rows,{role:'skater'});assert.equal(d['special-teams'].coverage.missingSourceEvents,2);
 rows[0].event_snapshot.events[1].teamId=hockeyId(99);assert.equal(calculateHockey(rows,{role:'skater'})['special-teams'].total,1);
 rows[0].event_snapshot.events[1]=structuredClone(event);rows[0].event_snapshot.events[1].details.netZone={code:'middle'};assert.throws(()=>calculateHockey(rows,{role:'skater'}),/Conflicting/);
});
test('012 correction invalidation, bounded venue cursor, replay, deletion, ownership and revocation use actual SQL',async()=>{
 const {pg,sql,repo}=await playerDatabase();try{await pg.exec(await readFile(new URL('../db/migrations/012_player_hockey.sql',import.meta.url),'utf8'));const env={...playerTestEnv,HMS_V2A_ORGANIZATION_ID:id(1)};const first=await seedHockeyFixtures({env,sql});assert.equal(first.inserted,157);assert.equal((await seedHockeyFixtures({env,sql})).inserted,0);const drain=await repo.drain(id(1),{limit:50});assert.deepEqual(drain.failures,[]);
 const player=hockeyId(1),service=createPlayerIntelligence({env,playerRepository:repo}),q={playerId:player,ids:hockeyModules.join(',')};await assert.rejects(service.modules('phm',q),e=>e.status===404);const state=await repo.state(id(1),player);await repo.updatePublication(id(1),player,{revision:Number(state.policy_revision),public:true,portraitAllowed:false});const d=await service.modules('phm',q);assert.equal(d.modules['special-teams'].total,79);
 const page=await service.games('phm',{playerId:player,venueId:hockeyId(100),limit:20});assert.equal(page.items.length,20);assert.ok(page.nextCursor);await assert.rejects(service.games('phm',{playerId:player,venueId:hockeyId(101),cursor:page.nextCursor}),e=>e.status===409);await assert.rejects(service.modules('euchl',q),e=>e.status===404);
 const generation=(await repo.state(id(1),player)).generation;await sql.query('update games set venue_id=$2,venue_name=$3 where game_id=$1',[hockeyId(1200),hockeyId(104),'DEMO corrected']);assert.ok((await repo.state(id(1),player)).generation>generation);await assert.rejects(service.modules('phm',q),e=>e.status===503);await repo.drain(id(1),{limit:50});assert.equal((await service.modules('phm',q)).modules['hockey-world'].items.find(v=>v.venueId===hockeyId(100)).observed,47);
 await sql.query('update games set event_snapshot=jsonb_set(event_snapshot,\'{events,0,details,goalType}\',\'{"name":"Power play"}\') where game_id=$1',[hockeyId(1200)]);await repo.drain(id(1),{limit:50});assert.equal((await service.modules('phm',q)).modules['special-teams'].counts.PP,20);
 await repo.removeGame(id(1),hockeyId(1200));await repo.drain(id(1),{limit:50});assert.equal((await service.modules('phm',q)).modules['special-teams'].total,78);const latest=await repo.state(id(1),player);await repo.updatePublication(id(1),player,{revision:Number(latest.policy_revision),public:false,portraitAllowed:false});await assert.rejects(service.modules('phm',q),e=>e.status===404);
 }finally{await pg.close();}
});
