import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {playerDatabase,insertPlayerGame,id} from '../scripts/player-test-support.mjs';
import {assertAcceptanceEnvironment,acceptanceProjectId} from '../scripts/acceptance/preview-environment.js';
import {createPublicPortalHandler} from '../src/web/public-portal-handler.js';
import {playerRepository} from '../src/infrastructure/player-intelligence-repository.js';
const env={VERCEL_ENV:'preview',VERCEL_PROJECT_ID:acceptanceProjectId,HMS_PREVIEW_PROJECT_ID:acceptanceProjectId,HMS_PLAYER_ACCEPTANCE:'1',HMS_PLAYER_ACCEPTANCE_SCHEMA:'pu_v1_acceptance',HMS_PREVIEW_DATABASE_NAME:'hms_preview',HMS_PREVIEW_DATABASE_USER:'hms_preview_app',DATABASE_URL:'postgresql://hms_preview_app:synthetic@ep-ancient-tree-bbl53ck0.c-15.us-east-1.aws.neon.tech/hms_preview?sslmode=require&options=-c%20search_path%3Dpu_v1_acceptance'};
test('acceptance overlay rejects production, privileged providers and public/shared schema',()=>{
 assert.equal(assertAcceptanceEnvironment(env).schema,'pu_v1_acceptance');
 for(const patch of [{VERCEL_ENV:'production'},{VERCEL_PROJECT_ID:'production'},{HMS_API_TOKEN:'forbidden'},{OPENAI_API_KEY:'forbidden'},{DATABASE_URL:env.DATABASE_URL.replace('pu_v1_acceptance','public')},{HMS_PHM_PORTAL_ADMIN_SECRET:'production-secret'}])assert.throws(()=>assertAcceptanceEnvironment({...env,...patch}));
});
test('fixture organizations are selectable only in the explicit Preview and never claim live API configuration',async()=>{
 for(const [environment,enabled]of [['preview',true],['production',false],['development',false]]){
  let body;const res={setHeader(){},status(){return this;},json(v){body=v;}};
  await createPublicPortalHandler({env:{VERCEL_ENV:environment,HMS_PLAYER_ACCEPTANCE:'1'}})({method:'GET',query:{action:'organizations'}},res);
  assert.equal(body.organizations.find(o=>o.code==='PHM').fixtureDataAvailable===true,enabled);
  assert.equal(body.organizations.find(o=>o.code==='EUCHL').fixtureDataAvailable===true,enabled);
  assert.ok(body.organizations.every(o=>!o.configured));
  assert.ok(body.organizations.filter(o=>!['PHM','EUCHL'].includes(o.code)).every(o=>!o.fixtureDataAvailable));
 }
});
test('calendar dates survive PostgreSQL Date parser time zones during aggregation',async()=>{
 const {pg,sql}=await playerDatabase();try{
  await insertPlayerGame(pg);const dateAware={query:async(text,values)=>{
   const rows=await sql.query(text,values);
   // Simulate a driver returning local-midnight Date for an uncast SQL date.
   return text.includes('from player_intelligence_facts')&&!text.includes('played_on::text')?rows.map(r=>({...r,played_on:new Date('2026-10-09T22:00:00Z')})):rows;
  }};
  const repo=playerRepository({sql:dateAware});await repo.drain(id(1));const s=await repo.state(id(1),id(50));
  assert.equal(s.projection.identity.observedOn,'2026-10-10');assert.equal(s.projection.buckets[0].firstDate,'2026-10-10');
 }finally{await pg.close();}
});
test('Player Intelligence 010 and pending Official Closing 009 coexist in both application orders',async()=>{
 const closing=await readFile(new URL('./fixtures/official-closing-009.sql',import.meta.url),'utf8'),player=await readFile(new URL('../db/migrations/010_player_intelligence.sql',import.meta.url),'utf8'),tool=await readFile(new URL('../db/migrations/006_tool_instances.sql',import.meta.url),'utf8');
 for(const order of [[closing,player],[player,closing]]){
  const {pg,repo}=await playerDatabase({includePlayerMigration:false});try{
   await pg.exec(tool);for(const source of order)await pg.exec(source);await pg.exec(await readFile(new URL('../db/migrations/011_player_performance.sql',import.meta.url),'utf8'));await pg.exec(await readFile(new URL('../db/migrations/012_player_hockey.sql',import.meta.url),'utf8'));await pg.exec(await readFile(new URL('../db/migrations/013_player_achievements.sql',import.meta.url),'utf8'));await insertPlayerGame(pg);await repo.drain(id(1));assert.ok((await repo.state(id(1),id(50))).projection.identity);
   await pg.query("insert into hms_tool_instances(tool,organization,slug,draft) values('official-closing-preview','PHM','compat',$1)",[JSON.stringify({versions:[{version:1}]})]);
   await assert.rejects(pg.query("delete from hms_tool_instances where tool='official-closing-preview'"),/immutable/);
   await pg.exec(player);assert.ok((await repo.state(id(1),id(50))).projection.identity);
  }finally{await pg.close();}
 }
});
