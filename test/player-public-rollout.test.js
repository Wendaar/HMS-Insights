import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {playerShareURL,cleanPlayerParams} from '../public/players/player-url.js';
import {playerAccessMode} from '../src/security/player-access.js';import {createPlayersHandler} from '../src/web/players-handler.js';
import {preparePlayerPopulation} from '../src/app/player-population.js';import {playerDatabase,playerTestEnv,id,insertPlayerGame} from '../scripts/player-test-support.mjs';
const env={...playerTestEnv,HMS_PLAYER_ACCESS_MODE:'owner',HMS_PLAYER_OWNER_SECRET:'test-owner-secret-more-than-32-characters',HMS_PLAYER_OWNER_ORGANIZATIONS:'PHM',HMS_PLAYER_PUBLIC_ORGANIZATIONS:'PHM'};
async function get(handler,query={},method='GET',body={}){const res={setHeader(){},status(code){this.code=code;return this;},json(data){this.data=data;}};await handler({method,headers:{},query:{org:'phm',...query},body},res);return res;}
test('share links omit empty filters and legacy sentinel values without dropping valid locked scopes',()=>{
 const url=playerShareURL('phm',id(50),{lang:'cs',seasonId:undefined,competitionId:id(11),teamId:id(20),role:'skater'});assert.ok(!url.includes('undefined'));assert.equal(new URL(url,'https://hms.test').searchParams.get('teamId'),id(20));
 assert.deepEqual(cleanPlayerParams({seasonId:'undefined',teamId:'null',phaseId:null,groupId:'',competitionId:id(11)}),{competitionId:id(11)});
 assert.equal(cleanPlayerParams({seasonId:'invalid'}).seasonId,'invalid');
});
test('PHM public directory keeps unpublished players, other organizations and operator mutations protected',async()=>{
 const {pg,sql,repo}=await playerDatabase();try{
  await pg.exec(await readFile(new URL('../db/migrations/013_player_achievements.sql',import.meta.url),'utf8'));
  await insertPlayerGame(pg,{player:50});await insertPlayerGame(pg,{game:101,player:51});await insertPlayerGame(pg,{game:102,player:52});await repo.drain(id(1));
  // Explicitly hidden player must never be republished by the rollout batch.
  await repo.updatePublication(id(1),id(51),{revision:0,public:false,portraitAllowed:false});
  await preparePlayerPopulation('phm',{operation:'players',seasonId:id(10)},{env,sql});
  await assert.rejects(preparePlayerPopulation('phm',{operation:'publish-prepared'},{env,sql}),TypeError);
  const release=await preparePlayerPopulation('phm',{operation:'publish-prepared',publicationApproved:true,portraitAllowed:true},{env,sql});assert.equal(release.published,2);
  assert.equal((await preparePlayerPopulation('phm',{operation:'publish-prepared',publicationApproved:true,portraitAllowed:true},{env,sql})).published,0);
  assert.equal((await repo.state(id(1),id(51))).public,false);
  const handler=createPlayersHandler({env,sql,fetchImpl:()=>{throw Error('Public reads must not request HMS');}}),before=await sql.query('select count(*)::int n from player_intelligence_publications');
  assert.equal(playerAccessMode(env,{code:'PHM'}),'public');assert.equal(playerAccessMode(env,{code:'EUCHL'}),'owner');assert.equal(playerAccessMode({...env,HMS_PLAYER_ACCESS_MODE:'off'},{code:'PHM'}),'off');
  const access=await get(handler,{action:'access'});assert.equal(access.data.mode,'public');assert.equal(access.data.directory,true);
  const search=await get(handler,{action:'search',directory:'1',q:''});assert.equal(search.code,200);assert.equal(search.data.items.length,2);
  for(const action of ['profile','achievements','games','contexts','breakdown','rankings'])assert.equal((await get(handler,{action,playerId:id(50)})).code,200,action);
  assert.equal((await get(handler,{action:'profile',playerId:id(51)})).code,404);
  assert.equal((await get(handler,{action:'profile',org:'euchl',playerId:id(50)})).code,401);
  assert.equal((await get(handler,{action:'profile',playerId:id(50),preview:'1'})).code,401);
  assert.equal((await get(handler,{action:'population'},'POST',{operation:'publish-prepared',publicationApproved:true,portraitAllowed:true})).code,401);
  assert.deepEqual(await sql.query('select count(*)::int n from player_intelligence_publications'),before);
 }finally{await pg.close();}
});
test('operator ranking preparation uses one complete official table and rejects unknown team ownership',async()=>{
 const {pg,sql}=await playerDatabase();try{await insertPlayerGame(pg);let calls=0;const rows=[{PlayerId:id(50),TeamId:id(20),FirstName:'Test',LastName:'Player',GP:1,G:2,A:1,Stars:0}];
 const options={env,sql,fetchImpl:async url=>{calls++;assert.equal(new URL(url).pathname,'/public/playersStats');assert.equal(new URL(url).searchParams.get('seasonId'),id(10));return new Response(JSON.stringify(rows));}};
 const result=await preparePlayerPopulation('phm',{operation:'rankings',seasonId:id(10),role:'skater'},options);assert.equal(result.refreshed,true);assert.equal(result.population,1);assert.equal(calls,1);assert.equal(result.metrics.upstream,1);
 rows[0].TeamId=id(99);await assert.rejects(preparePlayerPopulation('phm',{operation:'rankings',seasonId:id(10),role:'skater'},options),/Incomplete ranking population/);
 }finally{await pg.close();}
});
