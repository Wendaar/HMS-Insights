import test from 'node:test';import assert from 'node:assert/strict';
import {playerDatabase,insertPlayerGame,id} from '../scripts/player-test-support.mjs';
import {playerPreparationSnapshotSQL} from '../src/infrastructure/player-preparation-snapshot.js';
import {calculateHockey} from '../src/domain/player-hockey.js';
import {performanceContexts} from '../src/domain/player-performance.js';
import {prepareAchievements} from '../src/domain/player-achievements.js';

test('compact SQL preparation preserves skater/goalie analytics and achievements while excluding report bulk',async()=>{
 const {pg}=await playerDatabase();try{
  for(const [game,player,goalie] of [[100,50,false],[101,51,true]]){
   await insertPlayerGame(pg,{game,player,goalie});
   const snapshot=(await pg.query('select event_snapshot from games where game_id=$1',[id(game)])).rows[0].event_snapshot;
   Object.assign(snapshot,{clockBasis:'game-elapsed',acceptanceFixture:true,verifiedVenue:{verified:true,siteId:id(90)},reviewedVenue:{source:'owner-approved-demo-venue',venueId:id(90)},faceoffs:{unused:'x'.repeat(300000)},media:{unused:'x'.repeat(100000)},playerEvidenceSource:'verified-source',playerEvidence:{[id(player)]:{appearanceVerified:true,starsVerified:true,stars:1}},events:[...Array.from({length:400},(_,n)=>({id:'penalty'+n,type:'penalty',unused:'x'.repeat(500)})),{id:'goal1',type:'goal',player:{id:goalie?id(52):id(50)},allowedBy:{id:goalie?id(51):id(53)},teamId:id(goalie?21:20),clockSeconds:45,clock:'00:45',details:{}}]});
   await pg.query('update games set event_snapshot=$2::jsonb where game_id=$1',[id(game),JSON.stringify(snapshot)]);
  }
  const query=projection=>`select f.*,f.played_on::text,f.started_at::text,g.score_was_overridden,g.venue_id,g.venue_name,g.venue_logo_url,${projection} as event_snapshot from player_intelligence_facts f join games g using(game_id) order by f.game_id`;
  const full=(await pg.query(query('g.event_snapshot'))).rows,compact=(await pg.query(query(playerPreparationSnapshotSQL))).rows;
  assert.ok(Buffer.byteLength(JSON.stringify(compact))<Buffer.byteLength(JSON.stringify(full))/20);
  assert.equal(compact[0].event_snapshot.sourceEventCount,401);assert.equal(compact[0].event_snapshot.events.length,1);
  for(const key of ['roster','faceoffs','media','branding'])assert.equal(Object.hasOwn(compact[0].event_snapshot,key),false);
  for(const role of ['skater','goalie'])assert.deepEqual(calculateHockey(compact.filter(r=>r.role===role),{role}),calculateHockey(full.filter(r=>r.role===role),{role}));
  assert.deepEqual(performanceContexts(compact),performanceContexts(full));assert.deepEqual(prepareAchievements(compact),prepareAchievements(full));
 }finally{await pg.close();}
});

test('compact source keeps missing versus empty collections, original event bounds and conflicting goal evidence',async()=>{
 const {pg}=await playerDatabase();try{
  const compact=async snapshot=>(await pg.query(`select ${playerPreparationSnapshotSQL} as snapshot from(select $1::jsonb event_snapshot) g`,[JSON.stringify(snapshot)])).rows[0].snapshot;
  for(const events of [undefined,null,{},[]]){const result=await compact({collections:{goals:true},events});assert.equal(Array.isArray(result.events),Array.isArray(events));}
  const tooLarge=await compact({collections:{goals:true},events:Array.from({length:10001},()=>({type:'penalty'}))});
  const row=snapshot=>({game_id:id(100),player_id:id(50),team_id:id(20),role:'skater',fact:{},event_snapshot:snapshot});
  assert.throws(()=>calculateHockey([row(tooLarge)],{role:'skater'}),/Game event bound/);
  const goal={id:'duplicate',type:'goal',teamId:id(20),player:{id:id(50)}};
  const conflicting=await compact({collections:{goals:true},events:[goal,{...goal,clockSeconds:20}]});
  assert.throws(()=>calculateHockey([row(conflicting)],{role:'skater'}),/Conflicting canonical event/);
 }finally{await pg.close();}
});
