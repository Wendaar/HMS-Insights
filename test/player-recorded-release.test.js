import test from 'node:test';
import assert from 'node:assert/strict';
import {playerDatabase,playerTestEnv,insertPlayerGame,id} from '../scripts/player-test-support.mjs';
import {preparePlayerPopulation} from '../src/app/player-population.js';
import {verifyRecordedProfiles} from '../scripts/player-recorded-verify.mjs';
test('source completion ignores owned games outside the existing contribution population',async()=>{
 const {pg,sql}=await playerDatabase();try{await insertPlayerGame(pg,{goalie:true});await sql.query('delete from player_intelligence_facts');let reads=0;
 const r=await preparePlayerPopulation('phm',{operation:'repair-source-page'},{env:playerTestEnv,sql,fetchPublicGameMetadata:async()=>{reads++;throw Error('unexpected');}});assert.equal(r.processed,0);assert.equal(reads,0);
 }finally{await pg.close();}
});
test('final profile smoke reconciles prepared APIs using reads only',async()=>{
 const {pg,sql}=await playerDatabase();try{await insertPlayerGame(pg);await preparePlayerPopulation('phm',{operation:'repair-players',batchSize:1},{sql,env:playerTestEnv});const lines=[];
 const result=await verifyRecordedProfiles({id:id(1),code:'PHM'},{env:playerTestEnv,emit:l=>lines.push(l),sql:{query:async(t,v)=>{assert.match(t.trim(),/^select/i);return sql.query(t,v);}}});assert.equal(result.profiles,1);assert.ok(lines.some(l=>l.startsWith('HMS_RECORDED_PROFILE_VERIFIED')));
 }finally{await pg.close();}
});
