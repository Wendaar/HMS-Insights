import test from 'node:test';import assert from 'node:assert/strict';
import {preparePlayerCatalog,preparePlayerHistoryPage} from '../src/app/player-history.js';
import {PlayerHistoryError} from '../src/domain/player-history-error.js';
import {createPlayersHandler} from '../src/web/players-handler.js';import {organizationConfig} from '../src/app/organizations.js';
import {playerDatabase,playerTestEnv,id,insertPlayerGame} from '../scripts/player-test-support.mjs';import {toolSchema} from '../src/infrastructure/tool-instances.js';
const config={...organizationConfig('phm',playerTestEnv),token:'synthetic-test-only-token'},env={...playerTestEnv,HMS_PLAYER_ACCESS_MODE:'owner',HMS_PLAYER_PUBLIC_ORGANIZATIONS:'PHM'};
const catalog={org:'PHM',source:'hms-and-imported-seasons',items:[{seasonId:id(10),competitionId:id(11),competition:'PHM Cup',season:'2026-2027'},{seasonId:id(12),competitionId:id(11),competition:'PHM Cup',season:'2025-2026'},{seasonId:id(13),competitionId:id(14),competition:'Other PHM competition',season:'2024'}]};
test('operator receives bounded source diagnostics without raw errors or checkpoint writes; visitors never receive them',async()=>{
 const key='synthetic-owner-credential-at-least-32-characters',ownerEnv={...env,HMS_API_TOKEN:'synthetic-source-token',HMS_PLAYER_OWNER_SECRET:key,HMS_PLAYER_OWNER_ORGANIZATIONS:'PHM'},statements=[];
 const sql={query:async(t)=>{statements.push(t);if(t.includes('pg_stat_activity'))return [{active:1,blocked:0}];if(t.includes('hms_tool_instances'))return [{draft:{organizationId:config.id,items:catalog.items}}];throw Error('Unexpected SQL');}};
 const handler=createPlayersHandler({env:ownerEnv,sql,backfillHistoryPage:async()=>({failed:1,failures:[{gameId:id(101),error:'HMS API vrátilo 429 pro /api/v1/game?secret=must-never-leak'}]})});
 const res={setHeader(){},status(s){this.code=s;return this;},json(d){this.data=d;}};
 await handler({method:'POST',query:{org:'phm',action:'population'},headers:{authorization:'Bearer '+key},body:{operation:'history-page',seasonId:id(12)}},res);
 assert.equal(res.code,503);assert.equal(res.data.code,'HMS_SOURCE_HTTP_ERROR');assert.equal(res.data.sourceStatus,429);assert.equal(res.data.gameId,id(101));assert.ok(!JSON.stringify(res.data).includes('must-never-leak'));assert.ok(statements.every(t=>/^select /i.test(t)));
 const visitor=createPlayersHandler({env:ownerEnv,playerService:{profile:async()=>{throw new PlayerHistoryError('CHECKPOINT_CONFLICT');}}});
 await visitor({method:'GET',query:{org:'phm',action:'profile',playerId:id(50)},headers:{}},res);assert.equal(res.code,503);assert.equal(res.data.code,undefined);assert.equal(res.data.error,'Player data unavailable.');
});
test('persisted full catalog retains unimported seasons, owned default, and changed-data-only writes; public read never calls HMS',async()=>{
 const {pg,sql}=await playerDatabase();try{await pg.exec(toolSchema);const options={env,sql,controlContextCatalog:async()=>catalog};
  assert.equal((await preparePlayerCatalog(config,{defaultSeasonId:id(10)},options)).seasons,3);assert.equal((await preparePlayerCatalog(config,{},options)).saved,false);
  await assert.rejects(preparePlayerCatalog(config,{defaultSeasonId:id(99)},options),TypeError);
  const statements=[],handler=createPlayersHandler({env,sql:{query:async(t,v)=>{statements.push(t);return sql.query(t,v);}},fetchImpl:()=>{throw Error('No visitor upstream');}}),res={setHeader(){},status(n){this.code=n;return this;},json(d){this.data=d;}};
  await handler({method:'GET',headers:{},query:{org:'phm',action:'catalog'}},res);assert.equal(res.code,200);assert.equal(res.data.items.length,3);assert.equal(res.data.defaults.seasonId,id(10));assert.equal(statements.length,1);assert.ok(statements.every(t=>/^select /i.test(t)));
  await handler({method:'GET',headers:{},query:{org:'euchl',action:'catalog'}},res);assert.equal(res.code,401);
 }finally{await pg.close();}
});
test('real backfill failure flattening retains only SQLSTATE and game identity, never raw values or an advanced cursor',async()=>{
 const {pg,sql}=await playerDatabase();try{await pg.exec(toolSchema);await preparePlayerCatalog(config,{defaultSeasonId:id(10)},{env,sql,controlContextCatalog:async()=>catalog});
 await assert.rejects(preparePlayerHistoryPage(config,{seasonId:id(12)},{env,sql,metrics:{},loadGames:async()=>[{gameId:id(101),organizationId:config.id}],processHistoryGame:async()=>{throw Object.assign(Error('private source value and SQL must never escape'),{code:'22P02'});}}),e=>e.code==='SOURCE_VALUE_INVALID'&&e.databaseCode==='22P02'&&e.gameId===id(101)&&!JSON.stringify(e).includes('private source'));
 assert.equal((await sql.query("select count(*)::int n from hms_tool_instances where slug=$1",['history-'+id(12)]))[0].n,0);
 }finally{await pg.close();}
});
test('historical cursor resumes, skips existing canonical games and never fetches a game from another season',async()=>{
 const {pg,sql}=await playerDatabase();try{await pg.exec(toolSchema);await insertPlayerGame(pg);await preparePlayerCatalog(config,{defaultSeasonId:id(10)},{env,sql,controlContextCatalog:async()=>catalog});let called=0;
  const options={env,sql,metrics:{},processHistoryGame:()=>{throw Error('Existing game must not be fetched');},backfillHistoryPage:async o=>{assert.equal(o.limit,1);assert.equal(o.skip,called++);await o.processGame(id(100));return {processed:1,failed:0,nextSkip:o.skip+1,done:called===2};}};
  assert.equal((await preparePlayerHistoryPage(config,{seasonId:id(10)},options)).skipped,1);assert.equal((await preparePlayerHistoryPage(config,{seasonId:id(10)},options)).done,true);assert.equal((await preparePlayerHistoryPage(config,{seasonId:id(10)},options)).processed,0);assert.equal(called,2);
  await assert.rejects(preparePlayerHistoryPage(config,{seasonId:id(99)},options),TypeError);
  await assert.rejects(preparePlayerHistoryPage(config,{seasonId:id(12)},{...options,backfillHistoryPage:async o=>{await o.processGame(id(100));}}),e=>e.code==='CANONICAL_SCOPE_MISMATCH');
 }finally{await pg.close();}
});
test('wrong-tenant historical analysis cannot enter canonical transaction or advance the durable cursor',async()=>{
 const {pg,sql}=await playerDatabase();try{await pg.exec(toolSchema);await preparePlayerCatalog(config,{defaultSeasonId:id(10)},{env,sql,controlContextCatalog:async()=>catalog});let transactions=0;
  await assert.rejects(preparePlayerHistoryPage(config,{seasonId:id(12)},{env,sql,db:{transaction:()=>{transactions++;}},metrics:{},processHistoryGame:async(gameId,o)=>o.persist({game:{organizationId:playerTestEnv.HMS_EUCHL_ORGANIZATION_ID,seasonId:id(12)}}),backfillHistoryPage:async o=>{await o.processGame(id(101));}}),e=>e.code==='SOURCE_SCOPE_MISMATCH');
  assert.equal(transactions,0);assert.equal((await sql.query("select count(*)::int n from hms_tool_instances where slug=$1",['history-'+id(12)]))[0].n,0);
 }finally{await pg.close();}
});
test('historical adapter imports a canonical transaction, creates reusable facts and replays without another detail read',async()=>{
 const {pg,sql}=await playerDatabase();try{await pg.exec(toolSchema);await preparePlayerCatalog(config,{defaultSeasonId:id(10)},{env,sql,controlContextCatalog:async()=>catalog});let details=0;
 const game={gameId:id(100),organizationId:id(1),competitionId:id(11),competitionName:'PHM Cup',seasonId:id(12),seasonName:'2025-2026',groupId:id(30),groupName:'A',phaseId:id(40),phaseName:'Regular',status:'FINISHED',playedOn:'2025-10-10',startedAt:'2025-10-10T18:00:00Z',homeTeamId:id(20),awayTeamId:id(21),homeScore:2,awayScore:1,scoreWasOverridden:false,teamStats:[{teamId:id(20),teamName:'Wolves',side:'HOME',goals:2,goalsAgainst:1,scoreDifference:1,lineupSize:1,result:'WIN'},{teamId:id(21),teamName:'Bears',side:'AWAY',goals:1,goalsAgainst:2,scoreDifference:-1,lineupSize:0,result:'LOSS'}],playerStats:[{playerId:id(50),teamId:id(20),playerName:'Synthetic Player',goals:2,assists:1,pim:0}],goalieStats:[],players:[],eventSnapshot:{collections:{goals:true,penalties:true},roster:[{id:id(50),teamId:id(20),name:'Synthetic Player'}]}};
 const metrics={queries:0,transactions:0,bytes:0,sqlMs:0},db={query:(text,values)=>({text,values}),transaction:queries=>pg.transaction(async tx=>{const out=[];for(const q of queries)out.push((await tx.query(q.text,q.values)).rows);return out;})};
 const options={env,sql,db,metrics,processHistoryGame:async(gameId,o)=>{details++;return o.persist({game,priklepy:[]});},backfillHistoryPage:async o=>{await o.processGame(id(100));return {processed:1,failed:0,nextSkip:o.skip+1,done:false};}};
 assert.equal((await preparePlayerHistoryPage(config,{seasonId:id(12)},options)).processed,1);assert.equal((await preparePlayerHistoryPage(config,{seasonId:id(12)},options)).skipped,1);assert.equal(details,1);assert.equal(metrics.transactions,1);assert.ok(metrics.queries>2);assert.equal((await sql.query('select count(*)::int n from player_intelligence_facts where player_id=$1',[id(50)]))[0].n,1);
 }finally{await pg.close();}
});
