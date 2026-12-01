// Explicit deployment overlay; copied to api/game-summary.js by snapshot tooling.
import {AsyncLocalStorage} from 'node:async_hooks';
import {randomUUID} from 'node:crypto';
import {assertAcceptanceDatabase,createAcceptanceSql} from '../scripts/acceptance/preview-environment.js';
import {createPlayersHandler} from '../src/web/players-handler.js';
import {createWidgetsHandler} from '../src/web/widgets-handler.js';
import {createPublicPortalHandler} from '../src/web/public-portal-handler.js';
import {createGameReportHandler} from '../src/web/game-report-handler.js';
import {getGameSummary} from '../src/app/game-summary.js';
import {toolStore} from '../src/infrastructure/tool-instances.js';
import {organizationConfig} from '../src/app/organizations.js';
import {portalDirectory} from '../src/app/public-portal.js';
await assertAcceptanceDatabase();
const requests=new AsyncLocalStorage(),instance=randomUUID().slice(0,8),started=Date.now();let served=0;
const sql=createAcceptanceSql(process.env,{onBatch:r=>{const s=requests.getStore();if(s){s.batches++;s.queries+=r.queries;s.sqlMs+=r.ms;}}});
const options={env:process.env,sql,store:toolStore({env:process.env,sql,tool:'public-portal-preview'}),portalDirectory:async(org,seasonId,input)=>{
 const owned=organizationConfig(org,process.env),row=(await sql.query('select directory from acceptance_public_directories where organization_id=$1::uuid and season_id=$2::uuid',[owned.id,seasonId]))[0];
 return row?.directory??portalDirectory(org,seasonId,input);
},fetchImpl:async(url,init={})=>{
 const u=new URL(url);if(u.protocol!=='https:'||u.hostname!=='api.prod.hms.wootera.net'||!/^\/public\/(playersStats|goaliesStats|standings)$/.test(u.pathname)||new Headers(init.headers).has('authorization')||init.method&&init.method!=='GET')throw Error('Acceptance upstream blocked');
 const s=requests.getStore();if(s)s.upstream++;return fetch(url,init);
}};
const players=createPlayersHandler(options),widgets=createWidgetsHandler(options),portal=createPublicPortalHandler(options),report=createGameReportHandler({loadSummary:id=>getGameSummary(id,{sql}),loadPregame:async()=>null});
export default async function handler(req,res){
 const stats={batches:0,queries:0,sqlMs:0,upstream:0},t=performance.now(),cold=served++===0;
 const end=res.end;res.end=function(...args){if(!res.headersSent){res.setHeader('x-acceptance-instance',instance);res.setHeader('x-acceptance-cold',String(cold));res.setHeader('x-acceptance-age-ms',String(Date.now()-started));res.setHeader('x-acceptance-db-batches',stats.batches);res.setHeader('x-acceptance-db-queries',stats.queries);res.setHeader('x-acceptance-upstream',stats.upstream);res.setHeader('server-timing',`app;dur=${(performance.now()-t).toFixed(1)}, db;dur=${stats.sqlMs.toFixed(1)}`);}return end.apply(this,args);};
 return requests.run(stats,()=>({players,widgets,portal,report}[req.query?.view]??((r,s)=>s.status(404).json({error:'This route is disabled in isolated Player Universe Preview.'})))(req,res));
}
