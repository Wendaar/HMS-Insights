import {recordedSourceMissingSQL} from '../src/app/player-recorded-repair.js';
import {neon} from '@neondatabase/serverless';
import {organizationForId} from '../src/app/organizations.js';
// Explicit, read-only release sizing in the existing protected build context.
// No identities, sporting payloads, credentials or arbitrary SQL are exported.
export async function recordedInventory({env=process.env,db,emit=console.log}={}){
 if(!db&&(env.VERCEL_ENV!=='production'||env.VERCEL_PROJECT_ID!=='prj_BlCu86WpDG3wOoF6BC3GGpMJccHw'||env.HMS_RECORDED_PHASE!=='inventory'))throw Error('Explicit existing production inventory required');
 db??=neon(env.DATABASE_URL);
 const queries=[
  `select organization_id::text,season_id::text,role,count(*)::int facts,count(distinct game_id)::int games,count(distinct player_id)::int players,count(*) filter(where fact #>> '{evidence,starsVerified}' is distinct from 'true')::int missing_stars,count(*) filter(where role='goalie' and fact->>'pim' is null)::int missing_goalie_pim from player_intelligence_facts group by organization_id,season_id,role order by organization_id,season_id,role`,
  `select organization_id::text,count(*)::int players,count(*) filter(where generation=cached_generation)::int generation_current,count(*) filter(where projection->>'modelVersion'='player-intelligence-recorded-v2')::int convention_current from player_intelligence_state group by organization_id`,
  `select organization_id::text,model_version,count(*)::int projections from player_intelligence_modules group by organization_id,model_version`,
  `select organization_id::text,model_version,count(*)::int projections from player_achievement_projections group by organization_id,model_version`,
  `select g.organization_id::text,g.season_id::text,g.season_name,count(*)::int games,count(*) filter(where ${recordedSourceMissingSQL})::int source_pending from games g where g.status='FINISHED' and exists(select 1 from player_intelligence_facts f where f.organization_id=g.organization_id and f.game_id=g.game_id) group by g.organization_id,g.season_id,g.season_name order by g.organization_id,g.season_id`,
  `select current_database() db,current_setting('transaction_read_only') readonly,pg_database_size(current_database())::bigint database_bytes,(select count(*)::int from pg_stat_activity where datname=current_database() and state='active') active,(select count(*)::int from pg_stat_activity where datname=current_database() and wait_event_type='Lock' and query_start<now()-interval '3 seconds') blocked`
 ];
 const rows=await db.transaction([db.query("set local statement_timeout='10000'"),...queries.map(t=>db.query(t,[]))],{readOnly:true,isolationLevel:'RepeatableRead'});
 const result={at:new Date().toISOString(),readOnly:true,facts:rows[1],states:rows[2],modules:rows[3],achievements:rows[4],games:rows[5],resources:rows[6][0]};
 result.organizations=[...new Set(result.facts.map(r=>r.organization_id))].map(id=>({id,code:organizationForId(id,env)?.code??null}));
 if(result.resources.readonly!=='on'||result.resources.active>20||result.resources.blocked>0)throw Error('Read-only inventory pressure gate');
 for(const key of ['facts','states','modules','achievements','games'])for(const row of result[key])emit('HMS_RECORDED_INVENTORY_PART '+JSON.stringify({key,row}));emit('HMS_RECORDED_INVENTORY_HEADER '+JSON.stringify({at:result.at,readOnly:true,resources:result.resources,organizations:result.organizations}));return result;
}
