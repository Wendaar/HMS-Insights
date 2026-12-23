import {recordedPlayerFact} from '../domain/player-recorded-fact.js';
import {playerRecordedFactSQL} from './player-recorded-fact.js';
import {playerPreparationSnapshotSQL} from './player-preparation-snapshot.js';
import {packPlayerProjections,restoredProjectionSQL} from './player-projection-payload.js';
import {sportingImage} from '../../public/game-report-media.js';
import {isGameId} from '../domain/game-summary.js';
import {neon} from '@neondatabase/serverless';
import {aggregatePlayerFacts,playerModelVersion} from '../domain/player-intelligence.js';
import {performanceContexts,performanceVersion} from '../domain/player-performance.js';
export const playerNamespace=env=>env.VERCEL_ENV==='production'?'players':'players-preview';
export function playerRepository({env=process.env,sql}={}){
 const db=()=>sql??neon(env.DATABASE_URL),query=async(t,v=[])=>db().query(t,v),namespace=playerNamespace(env);
 return {
  async saveMetadata(org,items){
   if(items.length>20000||items.some(p=>!isGameId(p.playerId)||p.portraitUrl!==null&&!sportingImage(p.portraitUrl)))throw new TypeError('Player metadata');
   const incoming=[...new Map(items.map(p=>[p.playerId.toLowerCase(),{playerId:p.playerId.toLowerCase(),portraitUrl:sportingImage(p.portraitUrl),source:p.source}])).values()];
   if(!incoming.length)return [];
   return query(`with selected as(select p->>'playerId' player_id,p-'playerId' metadata from jsonb_array_elements($2::jsonb) p)
    update player_intelligence_state s set projection=jsonb_set(s.projection,'{metadata}',selected.metadata,true) from selected where s.organization_id=$1::uuid and s.player_id=selected.player_id::uuid and (not(s.projection?'metadata') or s.projection->'metadata'->>'portraitUrl' is distinct from selected.metadata->>'portraitUrl') returning s.player_id`,[org,JSON.stringify(incoming)]);
  },
  async catalog(org){return (await query("select draft from hms_tool_instances where tool='player-preparation' and organization=$1 and slug='scope-catalog'",[org]))[0]?.draft??null;},
  async state(org,player){return (await query(`select s.*,coalesce((select source_generation from player_achievement_jobs j where j.organization_id=s.organization_id and j.player_id=s.player_id),0) current_source_generation,coalesce(p.public,false) as public,coalesce(p.portrait_allowed,false) as portrait_allowed,coalesce(p.revision,0) as policy_revision from player_intelligence_state s left join player_intelligence_publications p on p.organization_id=s.organization_id and p.player_id=s.player_id and p.namespace=$3 where s.organization_id=$1::uuid and s.player_id=$2::uuid`,[org,player,namespace]))[0]??null;},
  async search(org,q,{offset=0,limit=20,manage=false,scope={}}={}){
   return query(`select s.player_id,s.projection->'identity'->>'name' as name,m.fact->>'team' as team,m.role,m.fact->>'teamLogoUrl' as team_logo_url,m.fact->>'number' as number,m.fact->>'position' as position,s.projection->'identity'->>'portraitUrl' as portrait_url,coalesce(p.portrait_allowed,false) as portrait_allowed,coalesce(p.public,false) as public,coalesce(p.revision,0) as revision
    from player_intelligence_state s left join player_intelligence_publications p on p.organization_id=s.organization_id and p.player_id=s.player_id and p.namespace=$3
    join lateral(select f.fact,f.role from player_intelligence_facts f where f.organization_id=s.organization_id and f.player_id=s.player_id and (($7::jsonb->>'role') is null or f.role=$7::jsonb->>'role') and (($7::jsonb->>'seasonId') is null or f.season_id=($7::jsonb->>'seasonId')::uuid) and (($7::jsonb->>'competitionId') is null or f.competition_id=($7::jsonb->>'competitionId')::uuid) and (($7::jsonb->>'groupId') is null or f.group_id=($7::jsonb->>'groupId')::uuid) and (($7::jsonb->>'phaseId') is null or f.phase_id=($7::jsonb->>'phaseId')::uuid) and (($7::jsonb->>'teamId') is null or f.team_id=($7::jsonb->>'teamId')::uuid) order by f.played_on desc,f.started_at desc,f.game_id desc,f.role limit 1) m on true
    where s.organization_id=$1::uuid and (p.public=true or $4::boolean) and s.projection->'identity'->>'name' ilike $2 escape '\\' order by name,s.player_id limit $5 offset $6`,[org,'%'+q.replace(/[\\%_]/g,'\\$&')+'%',namespace,manage,limit+1,offset,JSON.stringify(scope)]);
  },
  async directoryContexts(org,scope,{offset=0,limit=100,seasonIds=null,manage=false}={}){
   return query(`select distinct b->>'competitionId' as "competitionId",b->>'competition' as competition,b->>'seasonId' as "seasonId",b->>'season' as season,b->>'teamId' as "teamId",b->>'team' as team,b->>'role' as role
    from player_intelligence_state s left join player_intelligence_publications p on p.organization_id=s.organization_id and p.player_id=s.player_id and p.namespace=$2
    cross join lateral jsonb_array_elements(coalesce(s.projection->'buckets','[]')) b
    where s.organization_id=$1::uuid and (p.public=true or $7::boolean) and ($4::uuid[] is null or b->>'seasonId'=any($4::text[])) and not exists(select 1 from jsonb_each_text($3::jsonb) filter where filter.key in ('role','competitionId','seasonId','teamId','groupId','phaseId') and filter.value is not null and b->>filter.key is distinct from filter.value)
    order by competition,season,team,"competitionId","seasonId","teamId",role limit $5 offset $6`,[org,namespace,JSON.stringify(scope),seasonIds,limit+1,offset,manage]);
  },
  async publish(org,player,{revision,public:visible,portraitAllowed}){return (await query(`insert into player_intelligence_publications(namespace,organization_id,player_id,public,portrait_allowed) select $1,$2::uuid,$3::uuid,$4,$5 where $6=0 and exists(select 1 from player_intelligence_state where organization_id=$2::uuid and player_id=$3::uuid) on conflict(namespace,organization_id,player_id) do update set public=$4,portrait_allowed=$5,revision=player_intelligence_publications.revision+1,updated_at=now() where player_intelligence_publications.revision=$6 returning revision`,[namespace,org,player,visible,portraitAllowed,revision]))[0]??null;},
  async updatePublication(org,player,input){
   // Existing rows use explicit UPDATE (an INSERT SELECT with revision>0 has no input row).
   if(input.revision===0)return this.publish(org,player,input);
   return (await query(`update player_intelligence_publications set public=$4,portrait_allowed=$5,revision=revision+1,updated_at=now() where namespace=$1 and organization_id=$2::uuid and player_id=$3::uuid and revision=$6 returning revision`,[namespace,org,player,input.public,input.portraitAllowed,input.revision]))[0]??null;
  },
  async modules(org,player,key,generation){return (await query('select projection from player_intelligence_modules where organization_id=$1::uuid and player_id=$2::uuid and scope_key=$3 and generation=$4',[org,player,key,generation]))[0]?.projection??null;},
  async saveModules(org,player,generation,contexts){
   if(contexts.length>32){const results=[];for(let i=0;i<contexts.length;i+=32)results.push(...await this.saveModules(org,player,generation,contexts.slice(i,i+32)));return results;}
   if(Buffer.byteLength(JSON.stringify(contexts))>4000000)throw new RangeError('Module preparation payload bound');
   return query(`insert into player_intelligence_modules(organization_id,player_id,scope_key,generation,model_version,projection)
    select $1::uuid,$2::uuid,c->>'key',$3,$4,${restoredProjectionSQL('$5')} from jsonb_array_elements($5::jsonb->'contexts') c
    where exists(select 1 from player_intelligence_state where organization_id=$1::uuid and player_id=$2::uuid and generation=$3)
    on conflict(organization_id,player_id,scope_key) do update set generation=excluded.generation,model_version=excluded.model_version,projection=excluded.projection,aggregated_at=now() where player_intelligence_modules.generation<=excluded.generation and (player_intelligence_modules.generation is distinct from excluded.generation or player_intelligence_modules.model_version is distinct from excluded.model_version or player_intelligence_modules.projection is distinct from excluded.projection) returning scope_key`,[org,player,generation,performanceVersion,JSON.stringify(packPlayerProjections(contexts))]);
  },
  async games(org,player,scope,{last,limit=20,opponentId=null,recordMetric=null,recordValue=null,venueId=null}={}){
   const args=[org,player,scope.role],clauses=['f.organization_id=$1::uuid','f.player_id=$2::uuid','f.role=$3'];
   for(const k of ['competitionId','seasonId','groupId','phaseId','teamId'])if(scope[k]){args.push(scope[k]);clauses.push('f.'+k.replace(/[A-Z]/g,c=>'_'+c.toLowerCase())+`=$${args.length}::uuid`);}
   if(venueId){args.push(venueId);clauses.push(`exists(select 1 from games vg where vg.organization_id=f.organization_id and vg.game_id=f.game_id and vg.venue_id=$${args.length}::uuid)`);}
   if(opponentId){args.push(opponentId);clauses.push(`fact->>'opponentId'=$${args.length}`);}
   if(recordMetric){const expressions={goals:"(fact->>'goals')::numeric",assists:"(fact->>'assists')::numeric",points:"(fact->>'goals')::numeric+(fact->>'assists')::numeric",saves:"(fact->>'saves')::numeric"};if(!expressions[recordMetric])throw new TypeError('Record metric');args.push(recordValue);clauses.push(`(${expressions[recordMetric]})=$${args.length}::numeric`);}
   if(last){args.push(last[0],last[1],last[2]);clauses.push(`(f.played_on,f.started_at,f.game_id)<($${args.length-2}::date,$${args.length-1}::timestamp,$${args.length}::uuid)`);}
   args.push(limit+1);const rows=await query(`select f.game_id,f.played_on::text,f.started_at::text,f.team_id,${playerRecordedFactSQL} as fact from player_intelligence_facts f join games g on g.game_id=f.game_id and g.organization_id=f.organization_id where ${clauses.join(' and ')} order by f.played_on desc,f.started_at desc,f.game_id desc limit $${args.length}`,args);return rows.map(r=>({...r,fact:recordedPlayerFact(r.fact,scope.role)}));
  },
  async drain(org,{limit=5,playerIds=null}={}){
   // Explicit operator work also upgrades stale model versions. Public requests
   // only read prepared rows and can never enter this path.
   const dirty=await query(`select s.player_id,s.generation,coalesce(j.source_generation,0) source_generation from player_intelligence_state s left join player_achievement_jobs j using(organization_id,player_id) where s.organization_id=$1::uuid and ($3::uuid[] is null or s.player_id=any($3::uuid[])) and (s.generation<>s.cached_generation or s.projection->>'modelVersion' is distinct from $5 or coalesce((s.projection->>'sourceGeneration')::bigint,0)<>coalesce(j.source_generation,0) or (exists(select 1 from player_intelligence_facts ef where ef.organization_id=s.organization_id and ef.player_id=s.player_id) and not exists(select 1 from player_intelligence_modules m where m.organization_id=s.organization_id and m.player_id=s.player_id and m.model_version=$4))) and s.retry_after<=now() order by s.updated_at,s.player_id limit $2`,[org,limit,playerIds,performanceVersion,playerModelVersion]);let saved=0;const failures=[];
   for(const s of dirty){try{const rows=await query(`select f.organization_id,f.game_id,f.player_id,f.role,f.team_id,f.competition_id,f.season_id,f.group_id,f.phase_id,f.played_on::text,f.started_at::text,${playerRecordedFactSQL} as fact,g.venue_id,g.venue_name,g.venue_logo_url,${playerPreparationSnapshotSQL} as event_snapshot from player_intelligence_facts f join games g on g.game_id=f.game_id and g.organization_id=f.organization_id where f.organization_id=$1::uuid and f.player_id=$2::uuid order by f.played_on,f.started_at,f.game_id,f.role limit 20001`,[org,s.player_id]);const projection=aggregatePlayerFacts(rows);
    projection.sourceGeneration=Number(s.source_generation);const contexts=performanceContexts(rows).map(c=>({...c,projection:{...c.projection,sourceGeneration:Number(s.source_generation)}})),packed=JSON.stringify(packPlayerProjections(contexts));if(Buffer.byteLength(packed)>4000000)throw new RangeError('Atomic module payload bound');
    const updated=await query(`with guard as materialized(select st.player_id from player_intelligence_state st left join player_achievement_jobs j using(organization_id,player_id) where st.organization_id=$1::uuid and st.player_id=$2::uuid and st.generation=$3 and coalesce(j.source_generation,0)=$6 for update of st), modules as(insert into player_intelligence_modules(organization_id,player_id,scope_key,generation,model_version,projection) select $1::uuid,$2::uuid,c->>'key',$3,$5,${restoredProjectionSQL('$7')} from jsonb_array_elements($7::jsonb->'contexts') c cross join guard on conflict(organization_id,player_id,scope_key) do update set generation=excluded.generation,model_version=excluded.model_version,projection=excluded.projection,aggregated_at=now() returning scope_key), obsolete as(delete from player_intelligence_modules m where m.organization_id=$1::uuid and m.player_id=$2::uuid and exists(select 1 from guard) and not exists(select 1 from jsonb_array_elements($7::jsonb->'contexts') c where c->>'key'=m.scope_key) returning scope_key) update player_intelligence_state st set projection=case when st.projection?'metadata' then $4::jsonb||jsonb_build_object('metadata',st.projection->'metadata') else $4::jsonb end,cached_generation=$3,aggregated_at=now() where st.organization_id=$1::uuid and st.player_id=$2::uuid and exists(select 1 from guard) returning player_id`,[org,s.player_id,s.generation,JSON.stringify(projection),performanceVersion,s.source_generation,packed]);saved+=updated.length;

   }catch(error){failures.push({playerId:s.player_id,reason:error instanceof RangeError?'history-bound':'aggregation-unavailable'});await query("update player_intelligence_state set retry_after=now()+interval '1 minute',attempts=attempts+1 where organization_id=$1::uuid and player_id=$2::uuid and generation=$3",[org,s.player_id,s.generation]);}}
   return {processed:dirty.length,saved,failures};
  },
  async bootstrap(org,{after=null,limit=5,gameIds=null}={}){
   const games=await query('select game_id from games where organization_id=$1::uuid and ($4::uuid[] is null or game_id=any($4::uuid[])) and ($2::uuid is null or game_id>$2::uuid) order by game_id limit $3',[org,after,limit,gameIds]);
   for(const g of games)await query('select player_intelligence_refresh_game($1::uuid)',[g.game_id]);
   return {processed:games.length,next:games.at(-1)?.game_id??null,done:games.length<limit};
  },
  async removeGame(org,gameId){return query('with game_lock as(select pg_advisory_xact_lock(hashtextextended(lower($2::text),0))),tombstone as(update player_intelligence_game_owners set deleted=true,deletion_verified_at=now() where organization_id=$1::uuid and game_id=$2::uuid and exists(select 1 from game_lock) returning game_id) delete from games where organization_id=$1::uuid and game_id=$2::uuid and exists(select 1 from tombstone) returning game_id',[org,gameId]);},
  async orgGeneration(org){return Number((await query('select generation from player_intelligence_organizations where organization_id=$1::uuid',[org]))[0]?.generation??0);},
  async rankings(org,key,role,{proof=false,playerId=null,teamId=null}={}){return (await query("select case when $4::boolean then jsonb_build_object('verifiedScope',r.projection->'verifiedScope','verifiedTeamIds',r.projection->'verifiedTeamIds') else jsonb_build_object('minGames',r.projection->'minGames','ruleVersion',r.projection->'ruleVersion','items',coalesce((select jsonb_agg(item) from (select i.projection as item from player_intelligence_ranking_items i where i.organization_id=r.organization_id and i.scope_key=r.scope_key and i.role=r.role and i.player_id=$5::uuid and i.context_team_key=coalesce($6::text,'') order by i.record_key limit 51) selected),'[]'::jsonb)) end as projection,r.refreshed_at from player_intelligence_rankings r join player_intelligence_organizations o using(organization_id) where r.organization_id=$1::uuid and r.scope_key=$2 and r.role=$3 and ($4::boolean or r.source_generation=o.generation and (r.refreshed_at>now()-interval '5 minutes' or $7::boolean))",[org,key,role,proof,playerId,teamId,env.HMS_PLAYER_ACCESS_MODE==='owner']))[0]??null;},
  async saveRankings(org,key,role,projection,generation){
   const teamLogos=Object.fromEntries(projection.items.filter(p=>p.teamId&&p.teamLogoUrl).map(p=>[p.teamId,p.teamLogoUrl]));
   const teamNames=Object.fromEntries(projection.items.filter(p=>p.teamId&&p.team).map(p=>[p.teamId,p.team]));
   const playerIds=[...new Set(projection.items.map(p=>p.playerId))],teamIds=[...new Set(projection.items.flatMap(p=>[p.contextTeamId,p.teamId]).filter(Boolean))],metricNames=['points','stars','gaa','savePercentage','appearances','goals','assists','saves','wins'];
   if(projection.items.some(p=>!metricNames.includes(p.metric)))throw new TypeError('Unknown prepared ranking metric');
   const playerIndex=new Map(playerIds.map((id,i)=>[id,i])),teamIndex=new Map(teamIds.map((id,i)=>[id,i]));
   const payload=JSON.stringify({...projection,items:undefined,teamNames,teamLogos,playerIds,teamIds,metricNames,rows:projection.items.map(p=>[playerIndex.get(p.playerId),p.contextTeamId?teamIndex.get(p.contextTeamId):-1,p.teamId?teamIndex.get(p.teamId):-1,metricNames.indexOf(p.metric),p.value,p.rank,p.population])});
   if(Buffer.byteLength(payload)>8000000)throw new RangeError('Ranking refresh exceeds bounded payload');
   const result=await query(`with saved as (
    insert into player_intelligence_rankings(organization_id,scope_key,role,projection,source_generation)
    select $1::uuid,$2,$3,$4::jsonb-array['rows','playerIds','teamIds','metricNames','teamNames','teamLogos'],$5 where exists(select 1 from player_intelligence_organizations where organization_id=$1::uuid and generation=$5)
    on conflict(organization_id,scope_key,role) do update set projection=excluded.projection,source_generation=excluded.source_generation,refreshed_at=now() returning organization_id
   ), decoded as (
    select $4::jsonb->'playerIds'->>((i->>0)::int) player_id,
     case when (i->>1)::int>=0 then $4::jsonb->'teamIds'->>((i->>1)::int) else null end context_team,
     case when (i->>2)::int>=0 then $4::jsonb->'teamIds'->>((i->>2)::int) else null end record_team,
     $4::jsonb->'metricNames'->>((i->>3)::int) metric,i->4 value,i->5 rank,i->6 population
    from jsonb_array_elements($4::jsonb->'rows') i
   ), incoming as (
    select player_id||'|'||coalesce(context_team,'')||'|'||coalesce(record_team,'')||'|'||metric as record_key,
     player_id::uuid,coalesce(context_team,'') as context_team_key,
     jsonb_build_object('playerId',player_id,'contextTeamId',context_team,'teamId',record_team,'team',$4::jsonb->'teamNames'->>record_team,'teamLogoUrl',$4::jsonb->'teamLogos'->>record_team,'metric',metric,'value',value,'rank',rank,'population',population,'basis',case when metric in ('points','appearances','goals','assists') then 'official-person-totals' else 'official-player-team' end) as projection
    from decoded
   ), upserted as (
    insert into player_intelligence_ranking_items(organization_id,scope_key,role,record_key,player_id,context_team_key,projection)
    select $1::uuid,$2,$3,i.record_key,i.player_id,i.context_team_key,i.projection from incoming i cross join saved
    on conflict(organization_id,scope_key,role,record_key) do update set projection=excluded.projection returning record_key
   ), removed as (
    delete from player_intelligence_ranking_items old where old.organization_id=$1::uuid and old.scope_key=$2 and old.role=$3 and exists(select 1 from saved) and not exists(select 1 from incoming i where i.record_key=old.record_key) returning record_key
   ) select exists(select 1 from saved) as saved`,[org,key,role,payload,generation]);
   return result[0]?.saved===true;
  }
 };
}
