// Temporary, explicitly approved PR120 build-context operator. Remove on close.
// No HTTP entry point, credential export, schema change or automatic build drain.
import {randomUUID} from 'node:crypto';
import {neon,Pool,neonConfig} from '@neondatabase/serverless';
import {preparePlayerPopulation} from '../src/app/player-population.js';
import {organizationConfig} from '../src/app/organizations.js';
import {recordedInventory} from './player-recorded-inventory.mjs';
import {playerRecordedFactSQL} from '../src/infrastructure/player-recorded-fact.js';
import {recordedPlayerFact} from '../src/domain/player-recorded-fact.js';
import {performanceVersion} from '../src/domain/player-performance.js';
import {achievementVersion} from '../src/domain/player-achievements.js';

export const approvedRun='30afa35a-6088-4d8c-a8ec-906c40b9ec8c';
const cutoff='2026-12-23T15:30:15.132Z',expires='2026-12-24T15:30:15.132Z';
const canary='f630e01a-98ca-11f1-8bdf-ef2495d048f3';
const slug='recorded-production-'+approvedRun,owner='recorded-production',reserve=20200000;
export function assertRecordedActivation(env){
 if(env.VERCEL_ENV!=='production'||env.VERCEL_PROJECT_ID!=='prj_BlCu86WpDG3wOoF6BC3GGpMJccHw'||env.HMS_RECORDED_RUN!==approvedRun||Date.now()>Date.parse(expires)||!['preflight','canary-source','canary-players','sources','players','verify','close'].includes(env.HMS_RECORDED_STEP))throw Error('Explicit approved unexpired PR120 production activation required');
}
export async function releaseInvariants(sql,ids){
 return (await sql.query(`select
 (select md5(coalesce(string_agg(game_id::text||md5(event_snapshot::text)||coalesce(venue_id::text,''),'|' order by game_id),'')) from games where organization_id=any($1::uuid[]) and created_at<=$2::timestamptz) games_hash,
 (select count(*)::int from games where organization_id=any($1::uuid[]) and created_at<=$2::timestamptz) games,
 (select md5(coalesce(string_agg(to_jsonb(p)::text,'|' order by namespace,organization_id,player_id),'')) from player_intelligence_publications p where organization_id=any($1::uuid[])) publications_hash,
 (select md5(coalesce(string_agg(tool||organization||slug||published::text,'|' order by tool,organization,slug),'')) from hms_tool_instances where published is not null) published_tools_hash`,[ids,cutoff]))[0];
}
export async function runRecordedRelease(options={}){
 const env=options.env??process.env;assertRecordedActivation(env);
 if(options.db||env.HMS_RECORDED_STEP==='preflight')return executeRecordedRelease(options);
 // Reuse the established migration runner's single production connection.
 // It avoids a fresh HTTP connection for every bounded SQL statement.
 neonConfig.webSocketConstructor=globalThis.WebSocket;
 const pool=new Pool({connectionString:env.DATABASE_URL}),client=await pool.connect();
 try{await client.query("set statement_timeout='10000'");await client.query("set lock_timeout='2000'");return await executeRecordedRelease({...options,env,db:{query:async(t,v=[])=>(await client.query(t,v)).rows}});}finally{client.release();await pool.end();}
}
async function executeRecordedRelease({env=process.env,db,emit=console.log,maxMs=480000,worker=preparePlayerPopulation}={}){
 assertRecordedActivation(env);db??=neon(env.DATABASE_URL);const orgs=['PHM','EUCHL','BNHLH'].map(o=>organizationConfig(o,env)),ids=orgs.map(o=>o.id.toLowerCase()),step=env.HMS_RECORDED_STEP;
 if(new Set(ids).size!==3)throw Error('Three distinct configured tenants required');
 if(step==='preflight'){
  const inv=await recordedInventory({env,db,emit});
  if(inv.organizations.some(o=>!ids.includes(o.id))||inv.states.reduce((n,r)=>n+r.players,0)>3300||inv.games.reduce((n,r)=>n+r.games,0)>3200)throw Error('Approved inventory scope growth gate');
  const ro={query:async(t,v=[])=>{const r=await db.transaction([db.query("set local statement_timeout='10000'"),db.query(t,v)],{readOnly:true,isolationLevel:'RepeatableRead'});return r[1];}};
  emit('HMS_RECORDED_PREFLIGHT '+JSON.stringify({runId:approvedRun,cutoff,expires,invariants:await releaseInvariants(ro,ids)}));
  emit('HMS_RECORDED_EMPTY_STATES '+JSON.stringify(await ro.query("select organization_id::text,player_id::text,generation,cached_generation,projection->>'modelVersion' model,jsonb_array_length(coalesce(projection->'buckets','[]')) buckets,count(*) over()::int total from player_intelligence_state s where s.organization_id=any($1::uuid[]) and not exists(select 1 from player_intelligence_facts f where f.organization_id=s.organization_id and f.player_id=s.player_id) order by organization_id,player_id limit 5",[ids])));return;
 }
 const token=randomUUID(),started=Date.now();
 const initial={runId:approvedRun,cutoff,bytes:0,costUSD:0.03,upstream:0,batches:0,sourcePages:0,prepared:0,exceptions:0,leaseUntil:0,closed:false};
 await db.query("insert into hms_tool_instances(tool,organization,slug,draft) values('player-preparation',$1,$2,$3::jsonb) on conflict do nothing",[owner,slug,JSON.stringify(initial)]);
 const claim=await db.query("update hms_tool_instances set draft=draft||jsonb_build_object('lease',$3::text,'leaseUntil',$4::bigint,'costUSD',(draft->>'costUSD')::numeric+0.02),revision=revision+1 where tool='player-preparation' and organization=$1 and slug=$2 and (draft->>'leaseUntil')::bigint<$5 and draft->>'closed'='false' and (draft->>'costUSD')::numeric<1.98 returning draft",[owner,slug,token,Date.now()+600000,Date.now()]);
 if(claim.length!==1)throw Error('Release lease, closed state or forward cost gate');let ledger=claim[0].draft;
 if(ledger.invariants){const current=await releaseInvariants(db,ids);if(Object.keys(current).some(k=>current[k]!==ledger.invariants[k]))throw Error('Published access or canonical source invariant changed');}else ledger.invariants=await releaseInvariants(db,ids);
 const save=async()=>{const r=await db.query("update hms_tool_instances set draft=$4::jsonb,revision=revision+1,updated_at=now() where tool='player-preparation' and organization=$1 and slug=$2 and draft->>'lease'=$3 returning revision",[owner,slug,token,JSON.stringify(ledger)]);if(r.length!==1)throw Error('Release lease lost');};
 const emitLedger=()=>emit('HMS_RECORDED_LEDGER '+JSON.stringify({...ledger,lease:undefined,leaseUntil:undefined,invariants:undefined,canaryPlayers:undefined}));
 try{
  // The already-authorized PHM owner POST runs the same worker more cheaply
  // than long builds. Merge its durable cumulative receipt exactly once;
  // EUCHL/BNHLH retain the existing trusted build context and access policy.
  const receipt=JSON.parse(env.HMS_RECORDED_EXTERNAL_RECEIPT??'null');
  if(receipt){
   if(receipt.runId!==approvedRun)throw Error('External receipt run mismatch');
   const external={};for(const k of ['bytes','costUSD','upstream','sourcePages','prepared','batches','exceptions']){
    const value=receipt[k],previous=ledger.external?.[k]??0;
    if(typeof value!=='number'||!Number.isFinite(value)||value<previous||k!=='costUSD'&&!Number.isSafeInteger(value))throw Error('Monotonic cumulative operator receipt required');
    ledger[k]=(ledger[k]??0)+value-previous;external[k]=value;
   }
   ledger.external=external;if(ledger.bytes>6e9||ledger.costUSD>2||ledger.upstream>3500)throw Error('Combined forward budget gate');
  }
  for(const org of orgs){
   if(Date.now()-started>maxMs)break;if(step.startsWith('canary')&&org.code!=='PHM')continue;
   if(['verify','close'].includes(step)){const r=await worker(org.code,{operation:'repair-inventory'},{env,sql:db});ledger.bytes+=Math.max(50000,r.metrics?.bytes??0);emit('HMS_RECORDED_VERIFY '+JSON.stringify({org:org.code,...r}));if(r.pending!==0||r.scope.some(s=>s.source_pending!==0))throw Error('Population not fully prepared');if(step==='verify'){const {verifyRecordedProfiles}=await import('./player-recorded-verify.mjs');let bytes=0;const at=Date.now();await verifyRecordedProfiles(org,{env,emit,sql:{query:async(t,v=[])=>{const rows=await db.query(t,v);bytes+=Buffer.byteLength(JSON.stringify(v))+Buffer.byteLength(JSON.stringify(rows));if(bytes>10000000)throw Error('Read verification byte bound');return rows;}}});ledger.bytes+=bytes;ledger.costUSD+=(Date.now()-at)/1000*0.00055;}if(step==='close'&&org.code==='BNHLH')ledger.closed=true;continue;}
   if(['sources','players'].includes(step)&&!ledger.canaryVerified)throw Error('Canary not verified');
   if(step==='players'&&!orgs.every(o=>ledger.sourcesDone?.[o.code]))throw Error('Complete source pass required before population preparation');
   if(step==='sources'&&ledger.sourcesDone?.[org.code]||step==='players'&&ledger.playersDone?.[org.code])continue;
   let n=step==='canary-players'?(ledger.canaryIndex??0):0;
   while(Date.now()-started<maxMs){
    if(ledger.bytes+reserve>6e9||ledger.costUSD+0.025>2||ledger.upstream>=3500)throw Error('Forward budget gate; rollback reserves untouched');
    let input;if(step==='canary-source'){if(ledger.canarySource)break;input={operation:'repair-source-page',runId:approvedRun,scopeAt:cutoff,gameIds:[canary]};}
    else if(step==='canary-players'){if(!ledger.canarySource)throw Error('Canary source absent');input={operation:'repair-players',batchSize:1,playerIds:[ledger.canaryPlayers[n]]};if(!input.playerIds[0]){ledger.canaryPrepared=true;break;}}
    else input={operation:step==='sources'?'repair-source-page':'repair-players',runId:approvedRun,scopeAt:cutoff,batchSize:1};
    const beforeBytes=ledger.bytes,beforeCost=ledger.costUSD;ledger.bytes+=reserve;ledger.costUSD+=0.025;ledger.inflight={org:org.code,step,at:new Date().toISOString()};await save();
    let bytes=0;const at=Date.now(),sql={query:async(t,v=[])=>{bytes+=Buffer.byteLength(JSON.stringify(v));const rows=await db.query(t,v);bytes+=Buffer.byteLength(JSON.stringify(rows));return rows;}};
    const r=await worker(org.code,input,{env,sql});bytes=20000+Math.max(bytes,r.metrics?.bytes??0); // worker metrics include HTTP; no double billing of SQL
    if(bytes>reserve)throw Error('Measured batch exceeded reserved bytes');
    ledger.bytes=beforeBytes+bytes;ledger.costUSD=beforeCost+(Date.now()-at)/1000*0.00055+bytes/1e9*0.10;ledger.upstream+=r.metrics?.upstream??0;ledger.batches++;delete ledger.inflight;
    if(r.statistics?.failures?.length||r.achievements?.results?.some(x=>!x.saved))throw Error('Preparation/CAS failure; inspect before resume');
    if(r.result?.exceptions?.some(x=>x.reason==='HMS-metadata-unavailable'))throw Error('Source transport/schema unavailable; inspect before resume');
    ledger.sourcePages+=r.result?.changed??0;ledger.prepared+=r.statistics?.saved??0;ledger.exceptions+=r.result?.exceptions?.length??0;
    if(step==='canary-source'){ledger.canarySource=true;ledger.canaryPlayers=r.result.playerIds;emit('HMS_RECORDED_CANARY_SOURCE '+JSON.stringify({gameId:canary,changed:r.result.changed,added:r.result.added,exceptions:r.result.exceptions,backupSlug:r.result.backupSlug}));}
    n++;if(step==='canary-players')ledger.canaryIndex=n;
    if(['sources','players'].includes(step)&&(r.done||!r.processed)){const key=step==='sources'?'sourcesDone':'playersDone';ledger[key]={...ledger[key],[org.code]:true};}
    await save();
    if(n%25===0||step.startsWith('canary'))emitLedger();
    if(step==='canary-source'||step!=='canary-players'&&(!r.processed||r.done))break;
   }
   if(step==='canary-players'&&ledger.canaryPrepared){
    const row=(await db.query(`select f.role,${playerRecordedFactSQL} fact from player_intelligence_facts f join games g on g.game_id=f.game_id and g.organization_id=f.organization_id where f.organization_id=$1::uuid and f.game_id=$2::uuid and f.player_id='f4f5d9c6-b405-4b68-b366-53dcb40d2900'::uuid`,[org.id,canary]))[0],fact=row&&recordedPlayerFact(row.fact,row.role);
    if(!fact||fact.saves!==27||fact.ga!==9||fact.pim!==1.75||fact.evidence?.stars!==0)throw Error('Canary exact source metrics failed');ledger.canaryVerified=true;emit('HMS_RECORDED_CANARY_VERIFIED '+JSON.stringify({saves:fact.saves,ga:fact.ga,pim:fact.pim,stars:fact.evidence.stars}));
   }
  }
  if(step==='verify'){
   const inventory=await recordedInventory({env:{...env,HMS_RECORDED_PHASE:'inventory'},db:neon(env.DATABASE_URL),emit});
   ledger.bytes+=Buffer.byteLength(JSON.stringify(inventory))+20000;
   if(inventory.states.some(r=>r.players!==r.convention_current)||inventory.modules.some(r=>r.model_version!==performanceVersion)||inventory.achievements.some(r=>r.model_version!==achievementVersion))throw Error('Old population projections remain');
   emit('HMS_RECORDED_POPULATION_VERIFIED '+JSON.stringify({profiles:inventory.states.reduce((n,r)=>n+r.players,0),performanceProjections:inventory.modules.reduce((n,r)=>n+r.projections,0),achievementProjections:inventory.achievements.reduce((n,r)=>n+r.projections,0),oldModels:0}));
  }
 }finally{ledger.leaseUntil=0;await save();emitLedger();}
}
