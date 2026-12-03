import test from 'node:test';import assert from 'node:assert/strict';
import {playerOwnerSessionCookie,hasPlayerOwnerSession,PLAYER_OWNER_SESSION_SECONDS} from '../src/security/player-owner-session.js';
import {createPlayersHandler} from '../src/web/players-handler.js';
import {playerReturnTo} from '../public/players/owner-session.js';
import {playerTestEnv,id} from '../scripts/player-test-support.mjs';
const key='owner-only-test-capability-at-least-32-characters',org={code:'PHM',id:playerTestEnv.HMS_PHM_ORGANIZATION_ID},env={...playerTestEnv,VERCEL_ENV:'production',HMS_PLAYER_ACCESS_MODE:'owner',HMS_PLAYER_OWNER_SECRET:key,HMS_PLAYER_OWNER_ORGANIZATIONS:'PHM'};
async function call(handler,action,headers={},method='GET',extra={}){const values={},res={setHeader(k,v){values[k]=v;},status(n){this.code=n;return this;},json(data){this.data=data;return this;}};await handler({query:{org:'phm',action,...extra},headers:{host:'hms.test',...headers},method,body:{}},res);return {...res,headers:values};}
test('owner session is short-lived, HTTP-only, signed, tenant-bound and revoked by secret rotation',()=>{
 const cookie=playerOwnerSessionCookie(org,key,1000000),req={headers:{cookie:cookie.split(';')[0]}};
 for(const flag of ['Path=/api','HttpOnly','Secure','SameSite=Strict','Max-Age=28800'])assert.ok(cookie.includes(flag));assert.ok(!cookie.includes(key));
 assert.equal(hasPlayerOwnerSession(req,org,key,1000000),true);assert.equal(hasPlayerOwnerSession(req,{...org,id:id(2)},key,1000000),false);
 assert.equal(hasPlayerOwnerSession(req,{...org,code:'EUCHL'},key,1000000),false);assert.equal(hasPlayerOwnerSession(req,org,key+'rotated',1000000),false);assert.equal(hasPlayerOwnerSession(req,org,key,1000000+PLAYER_OWNER_SESSION_SECONDS*1000),false);assert.equal(hasPlayerOwnerSession(req,org,key,999000),false);
 assert.equal(hasPlayerOwnerSession({headers:{cookie:req.headers.cookie+'x'}},org,key,1000000),false);
});
test('login/logout do not touch the DB; cookie allows private reads but never operator mutations or CSRF',async()=>{
 let reads=0;const handler=createPlayersHandler({env,playerService:{search:async()=>{reads++;return {items:[]};}}});
 assert.equal((await call(handler,'login',{},'POST')).code,401);assert.equal((await call(handler,'login',{authorization:'Bearer '+playerTestEnv.HMS_PHM_PORTAL_ADMIN_SECRET},'POST')).code,401);
 assert.equal((await call(handler,'login',{authorization:'Bearer '+key,origin:'https://evil.test'},'POST')).code,403);
 const login=await call(handler,'login',{authorization:'Bearer '+key,origin:'https://hms.test'},'POST');assert.equal(login.code,200);assert.equal(reads,0);
 const cookie=login.headers['set-cookie'].split(';')[0];assert.equal((await call(handler,'search',{cookie})).code,200);assert.equal(reads,1);
 for(const action of ['bootstrap','drain','prepare-achievements','publish'])assert.equal((await call(handler,action,{cookie,origin:'https://hms.test'},'POST')).code,403);
 assert.equal((await call(handler,'search',{cookie},'GET',{org:'euchl'})).code,401);
 assert.equal((await call(handler,'logout',{cookie,origin:'https://evil.test'},'POST')).code,403);assert.equal((await call(handler,'logout',{cookie},'POST')).code,403);
 const logout=await call(handler,'logout',{cookie,origin:'https://hms.test'},'POST');assert.equal(logout.code,200);assert.match(logout.headers['set-cookie'],/Max-Age=0/);assert.equal(reads,1);
});
test('private login return URLs preserve profile context and reject external/foreign targets or secrets',()=>{
 const path='/players/phm/'+id(50);assert.equal(playerReturnTo(path+'?lang=cs&secret=never&seasonId='+id(10)+'#achievements','phm'),path+'?lang=cs&seasonId='+id(10)+'#achievements');
 for(const value of ['https://evil.test'+path,'//evil.test'+path,'/players/euchl/'+id(50),'/control','javascript:alert(1)'])assert.equal(playerReturnTo(value,'phm'),null);
});
