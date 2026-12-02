import {isGameId} from './game-summary.js';
import {sportingImage} from '../../public/game-report-media.js';
import {createHash} from 'node:crypto';
// Normalized adapter boundary, NOT an invented HMS endpoint or response schema.
// Actual HMS/Closing transport stays unavailable until assignments/publication
// semantics are verified. Test adapters may supply clearly synthetic records.
export function verifiedAwardAssignments(records,org,player){
 if(!Array.isArray(records)||records.length>1000)throw new RangeError('Award source bound');
 const seen=new Map();
 for(const r of records){
  if(r.organizationId!==org||r.playerId!==player||!['hms-award','official-closing'].includes(r.source)||r.published!==true||r.assignmentVerified!==true||r.scopeVerified!==true)continue;
  if(!['skater','goalie'].includes(r.role)||!isGameId(r.seasonId)||!isGameId(r.competitionId)||!r.sourceId||!r.assignmentId||!r.sourceRevision||typeof r.name!=='string'||!r.name.trim())throw new TypeError('Award assignment');
  const identity=[r.source,r.sourceId,r.assignmentId,r.seasonId,r.playerId].join('|');if(seen.has(identity)){if(JSON.stringify(seen.get(identity))!==JSON.stringify(r))throw new Error('Conflicting award assignment');continue;}seen.set(identity,r);
 }
 return [...seen.values()].map(r=>({id:'award-'+createHash('sha256').update(JSON.stringify([r.source,r.sourceId,r.assignmentId,r.seasonId,r.playerId,r.role])).digest('hex').slice(0,32),category:'awards',role:r.role,source:r.source,sourceId:r.sourceId,sourceRevision:r.sourceRevision,name:r.name.slice(0,160),seasonId:r.seasonId,competitionId:r.competitionId,...(isGameId(r.teamId)?{teamId:r.teamId}:{}),date:r.dateVerified===true&&/^\d{4}-\d{2}-\d{2}$/.test(r.awardedOn??'')?r.awardedOn:null,criterion:r.synthetic===true?'synthetic-assignment-fixture':'verified-individual-assignment',mediaUrl:r.mediaAllowed===true?sportingImage(r.mediaUrl):null}));
}
