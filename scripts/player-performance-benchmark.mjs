// Offline CPU/preparation bound. Hosted read timings are a separate measurement.
import {performanceContexts} from '../src/domain/player-performance.js';
import {fixtureFactRows,performanceScenarios,performanceId as id} from './player-performance-fixtures.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
const seed=fixtureFactRows(performanceScenarios[0],id(900))[0],results=[];
for(const size of [1,100,1000,20000]){
 const rows=Array.from({length:size},(_,i)=>{const date=new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10);return {...seed,game_id:id(10000+i),season_id:id(100+Math.floor(i/4000)),played_on:date,started_at:date+'T18:00',fact:{...seed.fact,season:'Synthetic '+Math.floor(i/4000)}};});
 const start=performance.now(),contexts=performanceContexts(rows),ms=performance.now()-start;
 results.push({canonicalGames:size,contexts:contexts.length,preparationMs:ms,storedBytes:Buffer.byteLength(JSON.stringify(contexts)),maxContextBytes:Math.max(...contexts.map(c=>Buffer.byteLength(JSON.stringify(c)))),maxMonthlyBins:Math.max(...contexts.map(c=>c.projection.development.monthly.length)),maxRollingBins:Math.max(...contexts.map(c=>c.projection.development.rolling.length))});
}
await mkdir('artifacts/player-performance',{recursive:true});await writeFile('artifacts/player-performance/preparation.json',JSON.stringify({environment:'Local Node CPU only; no database/network',results},null,2));console.log(JSON.stringify(results));
