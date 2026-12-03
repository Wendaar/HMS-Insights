import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=(await readFile(new URL('../public/players/app.js',import.meta.url),'utf8')).replace("import {mountPlayerProfile} from './profile.js';",'');
const run=new (Object.getPrototypeOf(async()=>{}).constructor)('document','location','fetch','mountPlayerProfile',source);
async function screen(mode){
 const button={disabled:false},form={elements:{secret:{value:''}},querySelector:()=>button},status={textContent:''},profile={replaceChildren(){this.cleared=true;}},root={querySelector:s=>({'[data-owner-access]':form,'[data-access-status]':status,'[data-private-profile]':profile})[s]},calls=[],requests=[];
 const location={pathname:'/players/phm/165b9433-e2a6-4cdc-ab62-0de8423e12d9',search:'?lang=cs&range=career'};
 const fetch=async(url,options)=>{requests.push({url,options});return {ok:true,json:async()=>({mode,authorized:options.headers?.authorization==='Bearer owner-test-code'})};};
 await run({querySelector:()=>root,documentElement:{}},location,fetch,(host,options)=>{const mounted={host,options,destroyed:false,destroy(){this.destroyed=true;}};calls.push(mounted);return mounted;});return {form,status,profile,calls,requests,location};
}
test('direct owner profile waits for verified bearer access, preserves URL context, and rejects an incorrect replacement code',async()=>{
 const s=await screen('owner');assert.equal(s.calls.length,0);
 s.form.elements.secret.value='incorrect';await s.form.onsubmit({preventDefault(){}});assert.equal(s.calls.length,0);assert.ok(s.status.textContent);
 s.form.elements.secret.value='owner-test-code';await s.form.onsubmit({preventDefault(){}});assert.equal(s.calls.length,1);assert.equal(s.calls[0].options.secret,'owner-test-code');assert.equal(s.calls[0].options.preview,true);assert.equal(s.calls[0].options.initialScope.range,'career');assert.equal(s.calls[0].options.playerId,'165b9433-e2a6-4cdc-ab62-0de8423e12d9');
 assert.ok(s.requests.every(r=>!r.url.includes('owner-test-code')));assert.equal(s.location.search,'?lang=cs&range=career');
 s.form.elements.secret.value='incorrect';await s.form.onsubmit({preventDefault(){}});assert.equal(s.calls[0].destroyed,true);assert.equal(s.profile.cleared,true);
});
test('existing public standalone profiles still mount without a credential form',async()=>{const s=await screen('public');assert.equal(s.calls.length,1);assert.equal(s.calls[0].options.secret,undefined);});
