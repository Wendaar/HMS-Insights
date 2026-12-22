import {sourcePlayerEvidence,playerEvidenceRevision} from '../domain/player-source-evidence.js';
import {fetchPublicGameMetadata} from '../hms/client.js';
import {isGameId} from '../domain/game-summary.js';
import {canonicalGoalieEvidence,unverifiedGoalieEvidence} from '../domain/player-goalie-evidence.js';
// One bounded metadata refresh, not a game/event/history reimport. Operator/tick only.
export async function refreshPlayerGameEvidence(config,{seasonId,gameIds}={},options){
 const {sql}=options;if(!isGameId(seasonId)||gameIds&&(!Array.isArray(gameIds)||gameIds.length!==1||!gameIds.every(isGameId)))throw new TypeError('One owned metadata game required');
 const rows=await sql.query(`select game_id,played_on::text,home_team_id,away_team_id,home_score,away_score,score_was_overridden,event_snapshot from games where organization_id=$1::uuid and season_id=$2::uuid and status='FINISHED' and ($3::uuid[] is null or game_id=any($3::uuid[])) and ($3::uuid[] is not null or event_snapshot->>'playerMetadataRevision' is distinct from $4) order by played_on desc,game_id limit 1`,[config.id,seasonId,gameIds??null,playerEvidenceRevision]);
 if(!rows.length)return {processed:0,changed:0,playerIds:[]};const g=rows[0],snapshot=g.event_snapshot??{},roster=snapshot.roster??[];
 const raw=await(options.fetchPublicGameMetadata??fetchPublicGameMetadata)(g.game_id,options);if(!raw)return {processed:1,changed:0,unavailable:true,playerIds:[]};
 const prepared=sourcePlayerEvidence({gameId:g.game_id,playedOn:g.played_on,homeTeamId:g.home_team_id,awayTeamId:g.away_team_id,homeScore:g.home_score,awayScore:g.away_score},raw,roster);
 const evidence={...snapshot.playerEvidence};for(const p of roster){const id=p.id.toLowerCase(),old=evidence[id]??{};evidence[id]={...old,starsVerified:prepared.evidence[id]?.starsVerified??false,stars:prepared.evidence[id]?.stars??null};}
 for(const p of roster.filter(p=>p.isGoalie===true))evidence[p.id.toLowerCase()]={...evidence[p.id.toLowerCase()],...unverifiedGoalieEvidence};
 const goalieRoster=[...roster.filter(p=>p.isGoalie!==true),...prepared.goalies];
 const goalieEvidence=canonicalGoalieEvidence({homeTeamId:g.home_team_id,awayTeamId:g.away_team_id,homeScore:g.home_score,awayScore:g.away_score},{...snapshot,goalieRosterVerified:prepared.goalieRosterVerified,scoreWasOverridden:g.score_was_overridden===true},goalieRoster);
 for(const [id,proof]of Object.entries(goalieEvidence))evidence[id]={...evidence[id],...proof};
 const next={...snapshot,playerEvidenceSource:'verified-source',playerEvidence:evidence,playerMetadataRevision:prepared.revision};
 const updated=await sql.query(`update games set event_snapshot=$4::jsonb where organization_id=$1::uuid and game_id=$2::uuid and event_snapshot=$3::jsonb and event_snapshot is distinct from $4::jsonb returning game_id`,[config.id,g.game_id,JSON.stringify(snapshot),JSON.stringify(next)]);
 if(updated.length)await sql.query('select player_intelligence_refresh_game($1::uuid)',[g.game_id]);
 const metadata=prepared.players.filter(p=>p.portraitUrl).map(p=>({playerId:p.playerId,portraitUrl:p.portraitUrl,source:'hms-public-game'}));if(metadata.length)await options.repository.saveMetadata(config.id,metadata);
 return {processed:1,changed:updated.length,starsKnown:prepared.starsKnown,gameId:g.game_id,playerIds:updated.length?[...new Set([...roster,...prepared.goalies].map(p=>p.id.toLowerCase()))]:[],metadata:metadata.length};
}
