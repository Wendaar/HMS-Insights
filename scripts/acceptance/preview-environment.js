// Imported by the acceptance deployment overlay only, never normal production.
import {neon} from '@neondatabase/serverless';
export const acceptanceProjectId='prj_ZevOpX8rnsypB6yAkcNThRNxh2Zi';
export const acceptanceSchema='pu_v1_acceptance';
const expectedHost='ep-ancient-tree-bbl53ck0.c-15.us-east-1.aws.neon.tech';
export function assertAcceptanceEnvironment(env=process.env){
 const fail=()=>{throw Error('Player acceptance requires the dedicated protected Preview project/database/schema.');};
 if(env.VERCEL_ENV!=='preview'||env.VERCEL_PROJECT_ID!==acceptanceProjectId||env.HMS_PREVIEW_PROJECT_ID!==acceptanceProjectId||env.HMS_PLAYER_ACCEPTANCE!=='1')fail();
 let u;try{u=new URL(env.DATABASE_URL);}catch{fail();}
 if(!['postgres:','postgresql:'].includes(u.protocol)||u.hostname.replace('-pooler.','.')!==expectedHost||u.pathname!=='/hms_preview'||u.username!=='hms_preview_app'||!u.password||!['require','verify-full'].includes(u.searchParams.get('sslmode'))||u.searchParams.has('options')&&u.searchParams.get('options')!==`-c search_path=${acceptanceSchema}`)fail();
 if(env.HMS_PREVIEW_DATABASE_NAME!=='hms_preview'||env.HMS_PREVIEW_DATABASE_USER!=='hms_preview_app'||env.HMS_PLAYER_ACCEPTANCE_SCHEMA!==acceptanceSchema)fail();
 for(const [key,value]of Object.entries(env)){
  if(!value)continue;
  if(/^(HMS(?:_[A-Z0-9]+)*_API_TOKEN|OPENAI_API_KEY|BLOB_READ_WRITE_TOKEN|SUPABASE_SERVICE_ROLE_KEY|SUPABASE_URL|NEON_API_KEY|FLICKR_API_KEY|ECOMAIL_API_KEY|CRON_SECRET)$/.test(key)||key.startsWith('HMS_BOOTSTRAP'))fail();
  if(/^HMS(?:_[A-Z0-9]+)*_SECRET$/.test(key)&&!value.startsWith('hms-preview-'))fail();
  if(/^(DATABASE_URL_UNPOOLED|POSTGRES_URL|POSTGRES_PRISMA_URL|POSTGRES_URL_NON_POOLING|POSTGRES_URL_NO_SSL)$/.test(key)&&value!==env.DATABASE_URL)fail();
 }
 return {project:acceptanceProjectId,database:'hms_preview',user:'hms_preview_app',schema:acceptanceSchema};
}
export async function assertAcceptanceDatabase(env=process.env){
 const expected=assertAcceptanceEnvironment(env),sql=createAcceptanceSql(env);
 const actual=(await sql.query("select current_database() db,current_user username,current_schema() schema,rolsuper,rolcreatedb,rolcreaterole,rolbypassrls from pg_roles where rolname=current_user"))[0];
 if(actual.db!==expected.database||actual.username!==expected.user||actual.schema!==expected.schema||actual.rolsuper||actual.rolcreatedb||actual.rolcreaterole||actual.rolbypassrls)throw Error('Acceptance database identity check failed.');
 return expected;
}
// Neon HTTP ignores connection-string startup options. Every request therefore
// executes SET LOCAL + work in ONE transaction, with no public-schema fallback.
export function createAcceptanceSql(env=process.env,{onBatch=()=>{}}={}){
 assertAcceptanceEnvironment(env);const raw=neon(env.DATABASE_URL),descriptor=Symbol('acceptance-query');
 const batch=async(queries,options)=>{const start=performance.now();try{return (await raw.transaction([raw.query(`set local search_path to ${acceptanceSchema}`),...queries],options)).slice(1);}finally{onBatch({queries:queries.length,statements:queries.length+1,ms:performance.now()-start});}};
 return {
  query(text,values=[]){const q=raw.query(text,values);return {[descriptor]:q,then(resolve,reject){return batch([q]).then(r=>r[0]).then(resolve,reject);}};},
  transaction(queries,options){return batch(queries.map(q=>{if(!q[descriptor])throw Error('Unscoped query in acceptance transaction');return q[descriptor];}),options);}
 };
}
