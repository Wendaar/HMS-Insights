// Explicit read-only evidence collection. No privileged HMS API or database.
import {writeFile,mkdir} from 'node:fs/promises';
const host='https://public.heromanagementsystem.com';
const summaries=[];
for(const gameId of ['F6321894-98CA-11F1-8BDF-EF2495D048F3','F6312E3A-98CA-11F1-8BDF-EF2495D048F3']){
 const r=await fetch(host+'/api/game-summary?'+new URLSearchParams({gameId}),{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Public report unavailable: '+r.status);const d=await r.json();
 if(d.gameId.toLowerCase()!==gameId.toLowerCase())throw Error('Report mismatch');
 // Public sporting allowlist, deliberately excluding arbitrary facts/raw events.
 summaries.push(Object.fromEntries(['gameId','seasonId','competitionId','groupId','phaseId','playedOn','startTime','competition','season','group','phase','home','away','players','goalies','provenance'].map(k=>[k,d[k]])));
}
const catalogs=[];for(const org of ['phm','euchl']){const r=await fetch(host+'/api/portal?'+new URLSearchParams({org,action:'public'}),{signal:AbortSignal.timeout(15000)});const d=await r.json();catalogs.push({org,status:r.status,seasons:d.seasons?.map(s=>({seasonId:s.seasonId,competitionId:s.competitionId,name:s.name}))??[]});}
await mkdir('artifacts/player-universe',{recursive:true});
await writeFile('artifacts/player-universe/public-census.json',JSON.stringify({readAt:new Date().toISOString(),basis:'two known public PHM reports and public published portal catalogs; not a full database/season census',games:summaries.map(d=>({gameId:d.gameId,date:d.playedOn,players:d.players.length,goalies:d.goalies.length,portraits:d.players.filter(p=>p.imageUrl).length,provenance:d.provenance})),catalogs},null,2));
await writeFile('artifacts/player-universe/public-reports.json',JSON.stringify(summaries,null,2));
console.log(JSON.stringify({reports:summaries.length,catalogs:catalogs.map(c=>({org:c.org,status:c.status,seasons:c.seasons.length})),output:'artifacts/player-universe/'}));
