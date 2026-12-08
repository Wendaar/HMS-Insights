import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {shortLinkStore} from '../src/infrastructure/short-link-store.js';
import {fixtureShortLinks,resolveShortLink} from '../src/app/short-links.js';
import {organizationConfig,organizationRegistry} from '../src/app/organizations.js';
import {publicRequestOrigin} from '../src/app/public-origin.js';
import {createGameDayHandler} from '../src/web/game-day-handler.js';
import {createShortLinkHandler} from '../src/web/short-link-handler.js';
import {invitationText} from '../public/studio/game-day-invitation.js';
const id=n=>`${String(n).padStart(8,'0')}-1111-4111-8111-111111111111`;
const env={HMS_EUCHL_ORGANIZATION_ID:id(9),HMS_STUDIO_ORGANIZATIONS:JSON.stringify([{code:'EUCHL',slug:'euchl',name:'EUCHL',publicOrigins:['https://league.example.com']}])};
const fixture=org=>({org,gameId:id(1),date:'2026-12-10',seasonId:id(2),groupId:id(3),phaseId:id(4),home:{id:id(5),name:'Home'},away:{id:id(6),name:'Away'},links:{game:'/game-center/'+id(1),compare:null}});
const req=(host,query={})=>({method:'GET',headers:{host},query});
const response=()=>({headers:{},setHeader(k,v){this.headers[k.toLowerCase()]=v;},status(c){this.code=c;return this;},send(body){this.body=body;},json(body){this.body=body;}});
test('real PostgreSQL migration: shared domains, organisations, languages, stable concurrent creation and collision retry',async()=>{
 const db=new PGlite();await db.exec(await readFile(new URL('../db/migrations/014_short_links.sql',import.meta.url),'utf8'));
 const sql={query:async(t,a)=>(await db.query(t,a)).rows};let sequence=0;
 const store=shortLinkStore({sql,randomCode:()=>String(++sequence).padStart(12,'0')}),options={env,shortStore:store};
 try{
  for(const code of ['PHM','EUCHL']){
   const org=organizationConfig(code,env),game=fixture(code);
   const links=await Promise.all(Array.from({length:6},()=>fixtureShortLinks(req('app.phmcup.cz'),org,game,options)));
   assert.equal(new Set(links.map(l=>l.game)).size,1);
   for(const host of ['app.phmcup.cz','public.heromanagementsystem.com',...(code==='EUCHL'?['league.example.com']:[])]){
    const link=await fixtureShortLinks(req(host),org,game,options);
    assert.equal(new URL(link.game).host,host);assert.equal(new URL(link.game).pathname,new URL(links[0].game).pathname);
    for(const lang of ['cs','en'])for(const kind of ['g','c']){
     const target=await resolveShortLink(req(host,{kind,code:link.game.split('/').at(-1),lang,org:code==='PHM'?'euchl':'phm',url:'https://evil.test'}),options);
     const url=new URL(target,`https://${host}`);assert.equal(url.host,host);assert.equal(url.searchParams.get('lang'),lang);
     if(kind==='g'){assert.equal(url.pathname,'/game-center/'+game.gameId);assert.equal(url.searchParams.get('org'),org.slug);}
     else{assert.equal(url.pathname,'/team-comparison/'+org.slug);for(const field of ['seasonId','groupId','phaseId'])assert.equal(url.searchParams.get(field),game[field]);assert.equal(url.searchParams.get('left'),game.home.id);assert.equal(url.searchParams.get('right'),game.away.id);}
    }
    for(const en of [true,false])assert.match(invitationText({...game,links:link},{en}),new RegExp(`https://${host.replaceAll('.','\\.')}/g/`));
   }
  }
  assert.equal((await db.query('select count(*)::int as n from hms_short_links')).rows[0].n,2);
  const first=(await db.query('select code from hms_short_links order by code limit 1')).rows[0].code;
  let calls=0;const collision=shortLinkStore({sql,randomCode:()=>++calls===1?first:'abcdefghijkl'});
  assert.equal((await collision.ensure(id(8),id(7),{})).code,'abcdefghijkl');assert.equal(calls,2);
  assert.equal(await resolveShortLink(req('app.phmcup.cz',{kind:'g',code:'missing12345'}),options),null);
  assert.equal(await resolveShortLink(req('app.phmcup.cz',{kind:'g',code:'../../evil'}),options),null);
  const foreign=await fixtureShortLinks(req('app.phmcup.cz'),organizationConfig('PHM',env),fixture('PHM'),options);
  await assert.rejects(resolveShortLink(req('league.example.com',{kind:'g',code:foreign.game.split('/').at(-1)}),options));
 }finally{await db.close();}
});
test('host validation, custom-domain ownership, registry and preview allowlist',()=>{
 const org=organizationConfig('PHM',env);
 for(const host of ['evil.test','app.phmcup.cz.evil.test','app.phmcup.cz:444','app.phmcup.cz/evil','league.example.com'])assert.throws(()=>publicRequestOrigin(req(host),org,env));
 const r=req('public.heromanagementsystem.com');r.headers['x-forwarded-host']='evil.test';assert.equal(publicRequestOrigin(r,org,env),'https://public.heromanagementsystem.com');
 assert.equal(publicRequestOrigin(req('safe.vercel.app'),org,{...env,VERCEL_ENV:'preview',VERCEL_URL:'safe.vercel.app'}),'https://safe.vercel.app');
 assert.equal(publicRequestOrigin(req('unique.vercel.app'),org,{...env,VERCEL_ENV:'preview',VERCEL_BRANCH_URL:'branch.vercel.app',VERCEL_URL:'unique.vercel.app'}),'https://unique.vercel.app');
 assert.throws(()=>publicRequestOrigin(req('other.vercel.app'),org,{...env,VERCEL_ENV:'preview',VERCEL_URL:'safe.vercel.app'}));
 assert.throws(()=>organizationRegistry({HMS_STUDIO_ORGANIZATIONS:JSON.stringify([{code:'EUCHL',slug:'euchl',name:'E',publicOrigins:['https://evil.test/path']}])}));
});
test('preview falls back to original links on storage failure, rejects foreign fixtures; resolver errors and methods',async()=>{
 const preview=fixture('PHM'),broken={ensure:async()=>{throw Error('offline');},find:async()=>{throw Error('offline');}};
 const handler=createGameDayHandler({env,shortStore:broken,preview:async()=>structuredClone(preview)}),r=response();
 await handler(req('app.phmcup.cz',{action:'preview',org:'PHM',gameId:preview.gameId}),r);assert.equal(r.code,200);assert.deepEqual(r.body.links,preview.links);
 const foreign=response();await handler(req('app.phmcup.cz',{action:'preview',org:'PHM',gameId:id(7)}),foreign);assert.equal(foreign.code,400);
 const resolver=createShortLinkHandler({env,shortStore:broken});
 for(const [request,status]of [[{...req('app.phmcup.cz'),method:'POST'},405],[req('app.phmcup.cz',{kind:'g',code:'abcdefghijkl'}),503],[req('app.phmcup.cz',{kind:'g',code:'bad'}),404]]){const r=response();await resolver(request,r);assert.equal(r.code,status);assert.equal(r.headers['cache-control'],'private, no-store');}
});
test('slow storage is aborted and the invitation still returns its original links',async()=>{
 let aborted=false;
 const sql={query:async(t,a,{fetchOptions:{signal}})=>new Promise((resolve,reject)=>{
  const stop=()=>{aborted=true;reject(new DOMException('Timed out','AbortError'));};
  if(signal.aborted)stop();else signal.addEventListener('abort',stop,{once:true});
 })};
 const preview=fixture('PHM'),handler=createGameDayHandler({env,shortStore:shortLinkStore({sql}),preview:async()=>structuredClone(preview)}),r=response();
 // Keep the process alive while AbortSignal.timeout (unref'ed by Node) expires.
 const timer=setTimeout(()=>{},2500);
 try{await handler(req('app.phmcup.cz',{action:'preview',org:'PHM',gameId:preview.gameId}),r);assert.equal(aborted,true);assert.equal(r.code,200);assert.deepEqual(r.body.links,preview.links);}finally{clearTimeout(timer);}
});
