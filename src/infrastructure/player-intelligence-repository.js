import {neon} from '@neondatabase/serverless';
import {aggregatePlayerFacts} from '../domain/player-intelligence.js';
export const playerNamespace=env=>env.VERCEL_ENV==='production'?'players':'players-preview';
export function playerRepository({env=process.env,sql}={}){
 const db=()=>sql??neon(env.DATABASE_URL),query=async(t,v=[])=>db().query(t,v),namespace=playerNamespace(env);
 return {
  async state(org,player){return (await query(`select s.*,coalesce(p.public,false) as public,coalesce(p.portrait_allowed,false) as portrait_allowed,coalesce(p.revision,0) as policy_revision from player_intelligence_state s left join player_intelligence_publications p on p.organization_id=s.organization_id and p.player_id=s.player_id and p.namespace=$3 where s.organization_id=$1::uuid and s.player_id=$2::uuid`,[org,player,namespace]))[0]??null;},
  async search(org,q,{offset=0,limit=20,manage=false}={}){return query(`select s.player_id,s.projection->'identity'->>'name' as name,coalesce(p.public,false) as public,coalesce(p.revision,0) as revision from player_intelligence_state s left join player_intelligence_publications p on p.organization_id=s.organization_id and p.player_id=s.player_id and p.namespace=$3 where s.organization_id=$1::uuid and (p.public=true or $4::boolean) and s.projection->'identity'->>'name' ilike $2 escape '\' and exists(select 1 from player_intelligence_facts f where f.organization_id=s.organization_id and f.player_id=s.player_id) order by name,s.player_id limit $5 offset $6`,[org,'%'+q.replace(/[\\%_]/g,'\\$&')+'%',namespace,manage,limit+1,offset]);},
  async publish(org,player,{revision,public:visible,portraitAllowed}){return (await query(`insert into player_intelligence_publications(namespace,organization_id,player_id,public,portrait_allowed) select $1,$2::uuid,$3::uuid,$4,$5 where $6=0 and exists(select 1 from player_intelligence_state where organization_id=$2::uuid and player_id=$3::uuid) on conflict(namespace,organization_id,player_id) do update set public=$4,portrait_allowed=$5,revision=player_intelligence_publications.revision+1,updated_at=now() where player_intelligence_publications.revision=$6 returning revision`,[namespace,org,player,visible,portraitAllowed,revision]))[0]??null;},
  async updatePublication(org,player,input){
   // Existing rows use explicit UPDATE (an INSERT SELECT with revision>0 has no input row).
   if(input.revision===0)return this.publish(org,player,input);
   return (await query(`update player_intelligence_publications set public=$4,portrait_allowed=$5,revision=revision+1,updated_at=now() where namespace=$1 and organization_id=$2::uuid and player_id=$3::uuid and revision=$6 returning revision`,[namespace,org,player,input.public,input.portraitAllowed,input.revision]))[0]??null;
  },
  async games(org,player,scope,{last,limit=20}={}){
   const args=[org,player,scope.role],clauses=['organization_id=$1::uuid','player_id=$2::uuid','role=$3'];
   for(const k of ['competitionId','seasonId','groupId','phaseId','teamId'])if(scope[k]){args.push(scope[k]);clauses.push(k.replace(/[A-Z]/g,c=>'_'+c.toLowerCase())+`=$${args.length}::uuid`);}
   if(last){args.push(last[0],last[1],last[2]);clauses.push(`(played_on,started_at,game_id)<($${args.length-2}::date,$${args.length-1}::timestamp,$${args.length}::uuid)`);}
   args.push(limit+1);return query(`select game_id,played_on::text,started_at::text,team_id,fact from player_intelligence_facts where ${clauses.join(' and ')} order by played_on desc,started_at desc,game_id desc limit $${args.length}`,args);
  },
  async drain(org,{limit=5}={}){
   const dirty=await query('select player_id,generation from player_intelligence_state where organization_id=$1::uuid and generation<>cached_generation order by updated_at limit $2',[org,limit]);let saved=0;
   for(const s of dirty){const rows=await query('select * from player_intelligence_facts where organization_id=$1::uuid and player_id=$2::uuid order by played_on,game_id,role limit 20001',[org,s.player_id]);const projection=aggregatePlayerFacts(rows);
    const updated=await query('update player_intelligence_state set projection=$4::jsonb,cached_generation=$3,aggregated_at=now() where organization_id=$1::uuid and player_id=$2::uuid and generation=$3 returning player_id',[org,s.player_id,s.generation,JSON.stringify(projection)]);saved+=updated.length;
   }return {processed:dirty.length,saved};
  },
  async bootstrap(org,{after=null,limit=5}={}){
   const games=await query('select game_id from games where organization_id=$1::uuid and ($2::uuid is null or game_id>$2::uuid) order by game_id limit $3',[org,after,limit]);
   for(const g of games)await query('select player_intelligence_refresh_game($1::uuid)',[g.game_id]);
   return {processed:games.length,next:games.at(-1)?.game_id??null,done:games.length<limit};
  },
  async removeGame(org,gameId){return query('delete from games where organization_id=$1::uuid and game_id=$2::uuid returning game_id',[org,gameId]);},
  async rankings(org,key,role){return (await query("select projection,refreshed_at from player_intelligence_rankings where organization_id=$1::uuid and scope_key=$2 and role=$3 and refreshed_at>now()-interval '5 minutes'",[org,key,role]))[0]??null;},
  async saveRankings(org,key,role,projection){await query('insert into player_intelligence_rankings(organization_id,scope_key,role,projection) values($1::uuid,$2,$3,$4::jsonb) on conflict(organization_id,scope_key,role) do update set projection=excluded.projection,refreshed_at=now()',[org,key,role,JSON.stringify(projection)]);}
 };
}
