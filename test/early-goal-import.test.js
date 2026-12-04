import test from 'node:test';import assert from 'node:assert/strict';
import {detectPriklepy} from '../src/domain/rules.js';
import {detectedRows} from '../src/infrastructure/analysis-rows.js';
import {buildUpsert} from '../src/infrastructure/postgres-repository.js';
import {playerDatabase,insertPlayerGame,id} from '../scripts/player-test-support.mjs';
const game={gameId:id(100),organizationId:id(1),competitionId:id(11),seasonId:id(10),groupId:id(30),teamStats:[{teamId:id(20),teamName:'Synthetic Home',goals:2,goalsAgainst:0},{teamId:id(21),teamName:'Synthetic Away',goals:0,goalsAgainst:2}],playerStats:[],goalieStats:[],goals:[{eventId:id(501),playerId:id(50),playerName:'Synthetic Player',teamId:id(20),elapsedSeconds:15,gameTime:'0:15'},{eventId:id(502),playerId:id(50),playerName:'Synthetic Player',teamId:id(20),elapsedSeconds:59,gameTime:'0:59'}]};
test('two first-minute goals by the same scorer import and replay without duplicate-key failure or dropped evidence',async()=>{
 const {pg}=await playerDatabase();try{await insertPlayerGame(pg);const insights=detectPriklepy(game).filter(p=>p.type==='EARLY_GOAL');assert.equal(insights.length,2);assert.equal(new Set(insights.map(p=>p.id)).size,2);assert.ok(insights.some(p=>p.id===`${id(100)}:EARLY_GOAL:${id(50)}`));
 const q=buildUpsert('detected_priklepy',detectedRows(insights));await pg.query(q.text,q.values);await pg.query(q.text,q.values);const rows=(await pg.query("select facts from detected_priklepy where game_id=$1 and type='EARLY_GOAL'",[id(100)])).rows;assert.equal(rows.length,2);assert.deepEqual(rows.map(r=>r.facts.elapsedSeconds).sort((a,b)=>a-b),[15,59]);assert.deepEqual(detectPriklepy(game),detectPriklepy(structuredClone(game)));
 }finally{await pg.close();}
});
test('missing event IDs and unattributed quick goals retain separate deterministic insight identities',()=>{
 const goals=[15,30,59].map(elapsedSeconds=>({playerId:null,playerName:'Unknown',teamId:id(20),elapsedSeconds,gameTime:'0:'+elapsedSeconds}));const insights=detectPriklepy({...game,goals}).filter(p=>p.type==='EARLY_GOAL');assert.equal(insights.length,3);assert.equal(new Set(insights.map(p=>p.id)).size,3);assert.deepEqual(insights,detectPriklepy({...game,goals}).filter(p=>p.type==='EARLY_GOAL'));assert.ok(insights.every(p=>p.playerId===null));
});
