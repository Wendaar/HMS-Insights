import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {playerLoginURL} from '../public/players/owner-session.js';
import {playerModuleIds} from '../public/widgets/definitions.js';
import {cleanPlayerParams} from '../public/players/player-url.js';
const source=(await readFile(new URL('../public/players/app.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'');
const run=new (Object.getPrototypeOf(async()=>{}).constructor)('document','location','fetch','mountPlayerProfile','playerLoginURL','playerModuleIds','cleanPlayerParams',source);
async function screen(mode,authorized=false){
 const root={},calls=[],requests=[],redirects=[],location={pathname:'/players/phm/165b9433-e2a6-4cdc-ab62-0de8423e12d9',search:'?lang=cs&range=career',hash:'#achievements',replace:value=>redirects.push(value)};
 const fetch=async(url,options)=>{requests.push({url,options});return {ok:true,json:async()=>({mode,authorized})};};
 await run({querySelector:()=>root,documentElement:{}},location,fetch,(host,options)=>calls.push({host,options}),playerLoginURL,playerModuleIds,cleanPlayerParams);return {calls,requests,redirects,location};
}
test('unauthorized direct owner profile redirects to separate sign-in with safe context and never mounts private data',async()=>{
 const s=await screen('owner');assert.equal(s.calls.length,0);assert.equal(s.redirects.length,1);const q=new URL(s.redirects[0],'https://hms.test').searchParams;assert.equal(q.get('returnTo'),s.location.pathname+s.location.search+s.location.hash);assert.equal(q.get('org'),'phm');
});
test('authorized owner opens a clean profile using its HttpOnly session and redirects on expiry',async()=>{
 const s=await screen('owner',true);assert.equal(s.redirects.length,0);assert.equal(s.calls.length,1);const o=s.calls[0].options;assert.equal(o.preview,true);assert.equal(o.secret,undefined);assert.deepEqual(o.modules,playerModuleIds);assert.equal(o.initialScope.range,'career');assert.equal(o.playerId,'165b9433-e2a6-4cdc-ab62-0de8423e12d9');o.onAccessRequired();assert.equal(s.redirects.length,1);assert.ok(s.requests.every(r=>!r.options.headers?.authorization));
});
test('existing public standalone profiles still mount without a credential form or owner module override',async()=>{const s=await screen('public');assert.equal(s.calls.length,1);assert.equal(s.calls[0].options.preview,undefined);assert.equal(s.calls[0].options.secret,undefined);assert.equal(s.redirects.length,0);});
