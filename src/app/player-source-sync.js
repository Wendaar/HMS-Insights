import {sourcePlayerEvidence,playerEvidenceRevision} from '../domain/player-source-evidence.js';
import {fetchPublicGameMetadata} from '../hms/client.js';
import {isGameId} from '../domain/game-summary.js';
import {canonicalGoalieEvidence,unverifiedGoalieEvidence,resolveDefaultGoalieEvents} from '../domain/player-goalie-evidence.js';
import {recordedPlayerSourceFact} from '../domain/player-recorded-source.js';
import {createHash} from 'node:crypto';
// One bounded metadata refresh, not a game/event/history reimport. Operator/tick only.
export async function refreshPlayerGameEvidence(config,{seasonId,gameIds}={},options){
 const {sql}=options;if(!isGameId(seasonId)||gameIds&&(!Array.isArray(gameIds)||gameIds.length!==1||!gameIds.every(isGameId)))throw new TypeError('One owned metadata game required');
 const rows=await sql.query(`select game_id,played_on::text,home_team_id,away_team_id,home_score,away_score,score_was_overridden,event_snapshot from games where organization_id=$1::uuid and season_id=$2::uuid and status='FINISHED' and ($3::uuid[] is null or game_id=any($3::uuid[])) and ($3::uuid[] is not null or event_snapshot->>'playerMetadataRevision' is distinct from $4) order by played_on desc,game_id limit 1`,[config.id,seasonId,gameIds??null,playerEvidenceRevision]);
 if(!rows.length)return {processed:0,changed:0,playerIds:[]};const g=rows[0],snapshot=g.event_snapshot??{},roster=snapshot.roster??[];
 const raw=await(options.fetchPublicGameMetadata??fetchPublicGameMetadata)(g.game_id,options);if(!raw)return {processed:1,changed:0,unavailable:true,playerIds:[]};
 const identity={gameId:g.game_id,playedOn:g.played_on,homeTeamId:g.home_team_id,awayTeamId:g.away_team_id,homeScore:g.home_score,awayScore:g.away_score,homeSaves:raw.HomeTeamSaves,awaySaves:raw.AwayTeamSaves};
 let prepared=sourcePlayerEvidence(identity,raw,roster);
 if(new Set(prepared.goalies.map(p=>p.id)).size!==prepared.goalies.length)throw new TypeError('Duplicate source goalie');
 // Old public-report imports could omit a listed keeper with no named events.
 // Recover the lineup observation only; the eligibility mapper still needs proof of play.
 for(const p of prepared.goalies)if(roster.some(r=>r.id.toLowerCase()===p.id&&(r.teamId.toLowerCase()!==p.teamId||r.isGoalie!==true)))throw new TypeError('Source goalie role/team conflicts with canonical roster');
 const additions=prepared.goalies.filter(p=>!roster.some(r=>r.id.toLowerCase()===p.id)),nextRoster=[...roster,...additions];
 if(nextRoster.length>100)throw new RangeError('Corrected roster bound');
 if(additions.length)prepared=sourcePlayerEvidence(identity,raw,nextRoster);
 const evidence={...snapshot.playerEvidence};for(const p of nextRoster){const id=p.id.toLowerCase(),old=evidence[id]??{};evidence[id]={...old,starsVerified:prepared.evidence[id]?.starsVerified??false,stars:prepared.evidence[id]?.stars??null};}
 for(const p of roster.filter(p=>p.isGoalie===true))evidence[p.id.toLowerCase()]={...evidence[p.id.toLowerCase()],...unverifiedGoalieEvidence};
 const goalieRoster=[...roster.filter(p=>p.isGoalie!==true),...prepared.goalies];
 const resolved=resolveDefaultGoalieEvents(identity,snapshot,prepared.goalies);
 const goalieEvidence=canonicalGoalieEvidence(identity,{...resolved,goalieRosterVerified:prepared.goalieRosterVerified,scoreWasOverridden:g.score_was_overridden===true},goalieRoster);
 for(const [id,proof]of Object.entries(goalieEvidence))evidence[id]={...evidence[id],...proof};
 const next={...resolved,roster:nextRoster,playerEvidenceSource:'verified-source',playerEvidence:evidence,playerMetadataRevision:prepared.revision};
 const updated=await sql.query(`update games set event_snapshot=$4::jsonb where organization_id=$1::uuid and game_id=$2::uuid and event_snapshot=$3::jsonb and event_snapshot is distinct from $4::jsonb returning game_id`,[config.id,g.game_id,JSON.stringify(snapshot),JSON.stringify(next)]);
 if(updated.length)await sql.query('select player_intelligence_refresh_game($1::uuid)',[g.game_id]);
 const metadata=prepared.players.filter(p=>p.portraitUrl).map(p=>({playerId:p.playerId,portraitUrl:p.portraitUrl,source:'hms-public-game'}));if(metadata.length&&!options.statisticalOnly)await options.repository.saveMetadata(config.id,metadata);
 return {processed:1,changed:updated.length,rosterAdded:additions.length,starsKnown:prepared.starsKnown,gameId:g.game_id,playerIds:updated.length?[...new Set([...roster,...prepared.goalies].map(p=>p.id.toLowerCase()))]:[],metadata:metadata.length,metadataWritten:options.statisticalOnly?0:metadata.length};
}
// Explicit operator-only repair of one existing player's contribution. Other
// players and the canonical game snapshot are untouched; replay is a no-op.
export async function refreshRecordedPlayerFact(config,{seasonId,gameIds,playerIds,dryRun=false,expectedFactHash,restoreFact},options){
 if(!isGameId(seasonId)||gameIds?.length!==1||!gameIds.every(isGameId)||playerIds?.length!==1||!playerIds.every(isGameId))throw new TypeError('One owned player and game required');
 const rows=await options.sql.query(`select f.player_id,f.team_id,f.role,f.fact,g.game_id,g.played_on::text,g.home_team_id,g.away_team_id,g.home_score,g.away_score from player_intelligence_facts f join games g on g.organization_id=f.organization_id and g.game_id=f.game_id where f.organization_id=$1::uuid and f.player_id=$2::uuid and f.game_id=$3::uuid and f.season_id=$4::uuid and g.status='FINISHED' order by f.role limit 2`,[config.id,playerIds[0],gameIds[0],seasonId]);
 if(rows.length!==1)throw new TypeError('Ambiguous or missing owned contribution');
 const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
 const row=rows[0],hash=f=>createHash('sha256').update(JSON.stringify(canonical(f))).digest('hex'),beforeHash=hash(row.fact);
 if(!dryRun&&(!/^[a-f0-9]{64}$/.test(expectedFactHash??'')||expectedFactHash!==beforeHash))throw new Error('Verified player fact preimage required');
 if(restoreFact!==undefined&&(!restoreFact||typeof restoreFact!=='object'||Array.isArray(restoreFact)||Buffer.byteLength(JSON.stringify(restoreFact))>16000))throw new TypeError('Invalid fact restore');
 const raw=restoreFact===undefined?await(options.fetchPublicGameMetadata??fetchPublicGameMetadata)(row.game_id,options):null;
 if(!raw&&restoreFact===undefined)return {processed:1,changed:0,unavailable:true,playerIds:[]};
 const game={gameId:row.game_id,playedOn:row.played_on,homeTeamId:row.home_team_id,awayTeamId:row.away_team_id,homeScore:row.home_score,awayScore:row.away_score};
 const fact=restoreFact??recordedPlayerSourceFact(game,raw,row);
 if(dryRun)return {processed:1,changed:0,dryRun:true,playerIds:[row.player_id],before:row.fact,after:fact,beforeHash,afterHash:hash(fact),metadataWritten:0};
 const changed=await options.sql.query(`update player_intelligence_facts set fact=$6::jsonb where organization_id=$1::uuid and player_id=$2::uuid and game_id=$3::uuid and role=$4 and fact=$5::jsonb and fact is distinct from $6::jsonb returning player_id`,[config.id,row.player_id,row.game_id,row.role,JSON.stringify(row.fact),JSON.stringify(fact)]);
 if(!changed.length){const current=await options.sql.query('select fact=$5::jsonb as unchanged from player_intelligence_facts where organization_id=$1::uuid and player_id=$2::uuid and game_id=$3::uuid and role=$4',[config.id,row.player_id,row.game_id,row.role,JSON.stringify(fact)]);if(current[0]?.unchanged!==true)throw new Error('Concurrent player source correction; retry from current fact');}
 return {processed:1,changed:changed.length,playerIds:[row.player_id],beforeHash,afterHash:hash(fact),metadataWritten:0};
}
