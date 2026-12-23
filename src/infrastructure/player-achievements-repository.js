import {playerRecordedFactSQL} from './player-recorded-fact.js';
import {playerPreparationSnapshotSQL} from './player-preparation-snapshot.js';
import {packPlayerProjections,restoredProjectionSQL} from './player-projection-payload.js';
import {neon} from '@neondatabase/serverless';
import {randomUUID} from 'node:crypto';
import {prepareAchievements,achievementVersion} from '../domain/player-achievements.js';
import {playerNamespace} from './player-intelligence-repository.js';
import {scopeKey} from '../domain/player-intelligence.js';
import {verifiedAwardAssignments} from '../domain/player-award-source.js';
// Every public method is SELECT-only. Preparation is an explicit protected action.
export function achievementRepository({env=process.env,sql,loadAwardAssignments}={}){
 const query=(t,v=[])=> (sql??neon(env.DATABASE_URL)).query(t,v),namespace=playerNamespace(env);
 const api={
  async read(org,player,scope,{preview=false}={}){
   return (await query(`select s.generation,coalesce(p.public,false) as public,
    case when s.generation=a.generation and j.source_generation=a.source_generation then a.projection else null end as projection,
    a.model_version is distinct from $5 as stale,a.prepared_at from player_intelligence_state s
    left join player_intelligence_publications p on p.organization_id=s.organization_id and p.player_id=s.player_id and p.namespace=$4
    left join player_achievement_jobs j on j.organization_id=s.organization_id and j.player_id=s.player_id
    left join player_achievement_projections a on a.organization_id=s.organization_id and a.player_id=s.player_id and a.scope_key=$3
    where s.organization_id=$1::uuid and s.player_id=$2::uuid and (p.public=true or $6::boolean)`,[org,player,scopeKey(scope),namespace,achievementVersion,preview]))[0]??null;
  },
  async evidence(org,player,scope,id,{offset=0,limit=20,generation,preview=false}={}){
   const args=[org,player,scope.role,id,generation],where=['organization_id=$1::uuid','player_id=$2::uuid','role=$3','definition_id=$4','generation=$5'];
   for(const k of ['seasonId','competitionId','teamId','groupId','phaseId'])if(scope[k]){args.push(scope[k]);where.push(k.replace(/[A-Z]/g,c=>'_'+c.toLowerCase())+'=$'+args.length+'::uuid');}
   args.push(namespace,preview);where.push(`exists(select 1 from player_intelligence_state s left join player_intelligence_publications p on p.organization_id=s.organization_id and p.player_id=s.player_id and p.namespace=$${args.length-1} where s.organization_id=player_achievement_occurrences.organization_id and s.player_id=player_achievement_occurrences.player_id and s.generation=$5 and (p.public=true or $${args.length}::boolean))`);
   args.push(limit+1,offset);return query(`select projection from player_achievement_occurrences where ${where.join(' and ')} order by played_on desc,occurrence_key limit $${args.length-1} offset $${args.length}`,args);
  },
  async inventory(org){return (await query(`select count(*)::int players,coalesce(sum((select count(*) from player_intelligence_facts f where f.organization_id=s.organization_id and f.player_id=s.player_id)),0)::int facts,count(*) filter(where j.cached_generation is distinct from s.generation or j.cached_source_generation is distinct from j.source_generation or j.model_version is distinct from $2)::int pending from player_intelligence_state s left join player_achievement_jobs j using(organization_id,player_id) where s.organization_id=$1::uuid`,[org,achievementVersion]))[0];},
  async resume(org){return query(`with limited as(select organization_id,player_id from player_achievement_jobs where organization_id=$1::uuid and attempts>=5 order by updated_at limit 100) update player_achievement_jobs j set attempts=0,retry_after=now() from limited l where j.organization_id=l.organization_id and j.player_id=l.player_id returning j.player_id`,[org]);},
  async drain(org,{limit=5,timeBudgetMs=15000,orgCode,playerIds=null}={}){
   if(!Number.isInteger(limit)||limit<1||limit>5)throw new TypeError('Achievement batch bound');
   const started=Date.now(),token=randomUUID(),results=[];
   // Bounded job discovery. No per-view writes. Expiring leases recover a crash.
   await query(`insert into player_achievement_jobs(organization_id,player_id) select organization_id,player_id from player_intelligence_state s where organization_id=$1::uuid and ($3::uuid[] is null or player_id=any($3::uuid[])) and not exists(select 1 from player_achievement_jobs j where j.organization_id=s.organization_id and j.player_id=s.player_id) order by player_id limit $2 on conflict do nothing`,[org,limit,playerIds]);
   const claimed=await query(`with candidates as(select j.organization_id,j.player_id from player_achievement_jobs j join player_intelligence_state s using(organization_id,player_id) where j.organization_id=$1::uuid and ($5::uuid[] is null or j.player_id=any($5::uuid[])) and (j.cached_generation<>s.generation or j.cached_source_generation<>j.source_generation or j.model_version<>$3) and j.attempts<5 and j.retry_after<=now() and j.lease_until<now() order by j.updated_at,j.player_id limit $2 for update of j skip locked)
    update player_achievement_jobs j set lease_token=$4,lease_until=now()+interval '60 seconds' from candidates c,player_intelligence_state s where j.organization_id=c.organization_id and j.player_id=c.player_id and s.organization_id=j.organization_id and s.player_id=j.player_id returning j.player_id,j.source_generation,s.generation`,[org,limit,achievementVersion,token,playerIds]);
   if(!claimed.length)return {processed:0,saved:0,results:[],elapsedMs:Date.now()-started};
   // One source query for a bounded batch, not one refresh per player. Frozen
   // editorial outputs only. Official HMS/Closing adapters stay unavailable.
   let editorial=[];
   try{editorial=await query(`select slug,published,md5(published::text) as revision from hms_tool_instances where tool='all-stars' and organization=$1 and published is not null order by slug limit 101`,[orgCode]);}catch(e){if(e.code!=='42P01')throw e;}
   const sourceUnavailable=editorial.length>100;editorial=editorial.slice(0,100);
   const awards=loadAwardAssignments?await loadAwardAssignments({organizationId:org,playerIds:claimed.map(j=>j.player_id)}):{state:'unavailable',records:[]};
   for(const j of claimed){
    if(Date.now()-started>timeBudgetMs)break;
    try{
     const rows=await query(`select f.organization_id,f.player_id,f.game_id,f.role,f.team_id,f.competition_id,f.season_id,f.group_id,f.phase_id,f.started_at,${playerRecordedFactSQL} as fact,f.played_on::text,g.score_was_overridden,g.venue_id,g.venue_name,g.venue_logo_url,${playerPreparationSnapshotSQL} as event_snapshot from player_intelligence_facts f join games g on g.organization_id=f.organization_id and g.game_id=f.game_id where f.organization_id=$1::uuid and f.player_id=$2::uuid order by f.played_on,f.started_at,f.game_id limit 20001`,[org,j.player_id]);
     const sources=verifiedAwardAssignments(awards.records,org,j.player_id);
     if(!sourceUnavailable)for(const e of editorial)for(const [role,people]of Object.entries(e.published.output?.lineup??{}))for(const p of people){
      if(p.playerId?.toLowerCase()!==j.player_id)continue;
      // Canonical ownership + exact published player/team/season. No name match.
      const owned=rows.find(r=>r.team_id===p.teamId&&r.season_id===e.published.seasonId&&r.group_id===e.published.groupId&&r.role===(role==='G'?'goalie':'skater'));if(!owned)continue;
      sources.push({id:'allstars-'+e.slug+'-'+role,category:'allstars',role:owned.role,source:'published-editorial',sourceId:e.slug,sourceRevision:e.revision,name:e.published.title.slice(0,100),seasonId:owned.season_id,competitionId:owned.competition_id,groupId:owned.group_id,teamId:owned.team_id,date:null,url:e.published.output?.coverage?.synthetic===true?null:'/all-stars/'+orgCode.toLowerCase()+'/'+e.slug,criterion:'published-manual-selection',mediaUrl:null});
     }
     const prepared=prepareAchievements(rows,{sources,sourceStates:{awards:awards.playerStates?.[j.player_id]??(awards.state==='prepared'?'prepared':'unavailable'),allstars:sourceUnavailable?'unavailable':'prepared'}}),packed=packPlayerProjections(prepared.projections),payload=JSON.stringify({...prepared,projections:packed.contexts,templates:packed.templates});
     if(Buffer.byteLength(payload)>4000000)throw new RangeError('Achievement preparation payload');
     // Single atomic statement: lock generation, update changed fingerprints,
     // replace current evidence, remove obsolete scopes, acknowledge CAS. A
     // correction during computation causes no committed stale output.
     const saved=await query(`with guard as materialized (select s.generation from player_intelligence_state s join player_achievement_jobs j using(organization_id,player_id) where s.organization_id=$1::uuid and s.player_id=$2::uuid and s.generation=$3 and j.source_generation=$4 and j.lease_token=$5 for update of s,j),
      projected as(insert into player_achievement_projections select $1::uuid,$2::uuid,c->>'key',$3,$4,$6,${restoredProjectionSQL('$7')},now() from jsonb_array_elements($7::jsonb->'projections') c cross join guard on conflict(organization_id,player_id,scope_key) do update set generation=excluded.generation,source_generation=excluded.source_generation,model_version=excluded.model_version,projection=excluded.projection,prepared_at=now() where (player_achievement_projections.generation,player_achievement_projections.source_generation,player_achievement_projections.model_version,player_achievement_projections.projection) is distinct from (excluded.generation,excluded.source_generation,excluded.model_version,excluded.projection) returning 1),
      obsolete as(delete from player_achievement_projections p where organization_id=$1::uuid and player_id=$2::uuid and exists(select 1 from guard) and not exists(select 1 from jsonb_array_elements($7::jsonb->'projections') c where c->>'key'=p.scope_key) returning 1),
      evidence as(insert into player_achievement_occurrences select $1::uuid,$2::uuid,c->>'role',c->>'id',c->>'key',$3,(c->>'seasonId')::uuid,(c->>'competitionId')::uuid,(c->>'teamId')::uuid,(c->>'groupId')::uuid,(c->>'phaseId')::uuid,(c->>'date')::date,c from jsonb_array_elements($7::jsonb->'occurrences') c cross join guard on conflict(organization_id,player_id,role,definition_id,occurrence_key) do update set generation=excluded.generation,season_id=excluded.season_id,competition_id=excluded.competition_id,team_id=excluded.team_id,group_id=excluded.group_id,phase_id=excluded.phase_id,played_on=excluded.played_on,projection=excluded.projection where (player_achievement_occurrences.generation,player_achievement_occurrences.projection) is distinct from (excluded.generation,excluded.projection) returning 1),
      removed as(delete from player_achievement_occurrences e where organization_id=$1::uuid and player_id=$2::uuid and exists(select 1 from guard) and not exists(select 1 from jsonb_array_elements($7::jsonb->'occurrences') c where c->>'key'=e.occurrence_key) returning 1)
      update player_achievement_jobs set cached_generation=$3,cached_source_generation=$4,model_version=$6,lease_token=null,lease_until='-infinity',attempts=0,prepared_at=now() where organization_id=$1::uuid and player_id=$2::uuid and exists(select 1 from guard) returning (select count(*) from projected)::int projections,(select count(*) from evidence)::int evidence`,[org,j.player_id,j.generation,j.source_generation,token,achievementVersion,payload]);
     results.push({saved:saved.length===1,...saved[0]});
    }catch(error){await query(`update player_achievement_jobs set attempts=attempts+1,retry_after=now()+make_interval(secs=>least(3600,power(2,least(attempts,10))*15+random()*5)::int),lease_until='-infinity',lease_token=null where organization_id=$1::uuid and player_id=$2::uuid and lease_token=$3`,[org,j.player_id,token]);results.push({saved:false,reason:error instanceof RangeError?'bound':'preparation-unavailable'});}
   }
   await query(`update player_achievement_jobs set lease_until='-infinity',lease_token=null where organization_id=$1::uuid and lease_token=$2`,[org,token]);
   return {processed:results.length,saved:results.filter(x=>x.saved).length,results,elapsedMs:Date.now()-started};
  }
 };return api;
}
