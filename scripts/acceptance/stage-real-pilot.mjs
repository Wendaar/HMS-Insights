// Private build input, deliberately absent from Git. Never run for production.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,basename,dirname} from 'node:path';
import {assertAcceptanceEnvironment} from './preview-environment.js';
import {isGameId} from '../../src/domain/game-summary.js';
export function validatePilotManifest(rows){
 if(!Array.isArray(rows)||rows.length<6||rows.length>10)throw new TypeError('Pilot requires 6–10 subjects');
 const seen=new Set(),keys=['playerId','name','role','scenario','note'];
 return rows.map(p=>{
  if(!p||Object.keys(p).some(k=>!keys.includes(k))||!isGameId(p.playerId)||seen.has(p.playerId.toLowerCase())||!['skater','goalie'].includes(p.role))throw new TypeError('Invalid pilot identity');
  for(const key of ['name','scenario','note'])if(typeof p[key]!=='string'||!p[key].trim()||p[key].length>(key==='note'?800:200)||/[\x00-\x1f<>]/.test(p[key]))throw new TypeError('Invalid pilot label');
  seen.add(p.playerId.toLowerCase());return Object.fromEntries(keys.map(k=>[k,k==='playerId'?p[k].toLowerCase():p[k]]));
 });
}
export async function stageRealPilot(sourceFile,destination,{env=process.env}={}){
 assertAcceptanceEnvironment(env);
 if(basename(destination)!=='_acceptance'||basename(dirname(destination))!=='public')throw Error('Explicit Preview artifact directory required');
 const rows=validatePilotManifest(JSON.parse(await readFile(sourceFile,'utf8')));
 await mkdir(destination,{recursive:true});await writeFile(resolve(destination,'pilot-profiles.json'),JSON.stringify(rows,null,2)+'\n');return {subjects:rows.length};
}
