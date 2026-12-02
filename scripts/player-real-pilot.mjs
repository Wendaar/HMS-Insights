// Explicit offline preparation runner. Never called by a profile request/job.
import {createHash} from 'node:crypto';
import {persistAnalysisPostgres} from '../src/infrastructure/postgres-repository.js';
import {playerRepository} from '../src/infrastructure/player-intelligence-repository.js';
import {assertAcceptanceDatabase} from './acceptance/preview-environment.js';

export async function prepareRealPilot(analyses,{env,sql,checkpoint=async()=>{},limit=5}){
 if(!Number.isInteger(limit)||limit<1||limit>5||analyses.length>limit)throw new RangeError('Pilot batch max 5');
 await assertAcceptanceDatabase(env);
 const results=[];
 for(const analysis of analyses){
  const game=analysis.game;
  if(game.organizationId!==env.HMS_PHM_ORGANIZATION_ID?.toLowerCase()||game.eventSnapshot?.pilotProvenance?.adapter!=='public-report-pilot.1'||game.eventSnapshot?.acceptanceFixture||!game.eventSnapshot?.roster?.length)throw Error('Verified PHM public pilot input required');
  const hash=createHash('sha256').update(JSON.stringify(analysis)).digest('hex'),start=performance.now();
  const old=(await sql.query("select organization_id,event_snapshot #>> '{pilotProvenance,fingerprint}' as fingerprint from games where game_id=$1::uuid",[game.gameId]))[0];
  if(old&&old.organization_id!==game.organizationId)throw Error('Canonical organization conflict');
  if(old?.fingerprint===hash){results.push({gameId:game.gameId,reused:true,ms:performance.now()-start});await checkpoint(results.at(-1));continue;}
  const input={...analysis,game:{...game,eventSnapshot:{...game.eventSnapshot,pilotProvenance:{...game.eventSnapshot.pilotProvenance,fingerprint:hash}}}};
  await persistAnalysisPostgres(input,{env,sql,ensureSchema:false,refreshSeasonInsights:false,refreshRankingInsight:false});
  results.push({gameId:game.gameId,reused:false,ms:performance.now()-start});await checkpoint(results.at(-1));
 }
 return results;
}
export async function drainRealPilot({env,sql,limit=5}){
 await assertAcceptanceDatabase(env);return playerRepository({env,sql}).drain(env.HMS_PHM_ORGANIZATION_ID,{limit});
}
