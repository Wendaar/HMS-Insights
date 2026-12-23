import test from 'node:test';
import assert from 'node:assert/strict';
import {approvedRun,assertRecordedActivation,runRecordedRelease} from '../scripts/player-recorded-release.mjs';
import {playerDatabase,playerTestEnv,insertPlayerGame,id} from '../scripts/player-test-support.mjs';
import {preparePlayerPopulation} from '../src/app/player-population.js';
const env={...playerTestEnv,HMS_BNHLH_ORGANIZATION_ID:id(3),VERCEL_ENV:'production',VERCEL_PROJECT_ID:'prj_BlCu86WpDG3wOoF6BC3GGpMJccHw',HMS_RECORDED_RUN:approvedRun,HMS_RECORDED_STEP:'sources'};
test('temporary release requires the exact project, one approved run and fixed phase',()=>{
 assert.doesNotThrow(()=>assertRecordedActivation(env));
 for(const change of [{VERCEL_ENV:'preview'},{HMS_RECORDED_RUN:'other'},{VERCEL_PROJECT_ID:'other'},{HMS_RECORDED_STEP:'sql'}])assert.throws(()=>assertRecordedActivation({...env,...change}));
});
test('temporary release retains a reservation and refuses forward work without the canary',async()=>{
 const {pg,sql}=await playerDatabase();try{let calls=0;
 await assert.rejects(runRecordedRelease({env,db:sql,emit:()=>{},worker:async()=>{calls++;}}),/Canary not verified/);assert.equal(calls,0);
 const row=(await sql.query("select draft from hms_tool_instances where organization='recorded-production'"))[0];assert.equal(row.draft.leaseUntil,0);
 row.draft.canaryVerified=true;row.draft.bytes=5990000000;await sql.query("update hms_tool_instances set draft=$1::jsonb where organization='recorded-production'",[JSON.stringify(row.draft)]);
 await assert.rejects(runRecordedRelease({env,db:sql,emit:()=>{},worker:async()=>{calls++;}}),/Forward budget gate/);assert.equal(calls,0);
 }finally{await pg.close();}
});
test('source completion ignores owned games outside the existing contribution population',async()=>{
 const {pg,sql}=await playerDatabase();try{await insertPlayerGame(pg,{goalie:true});await sql.query('delete from player_intelligence_facts');let reads=0;
 const r=await preparePlayerPopulation('phm',{operation:'repair-source-page'},{env:playerTestEnv,sql,fetchPublicGameMetadata:async()=>{reads++;throw Error('unexpected');}});assert.equal(r.processed,0);assert.equal(reads,0);
 }finally{await pg.close();}
});
