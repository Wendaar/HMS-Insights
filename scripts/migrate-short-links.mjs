import {readFile} from 'node:fs/promises';
import {neon} from '@neondatabase/serverless';
export async function migrateShortLinks({env=process.env,sql}={}){
 if(env.VERCEL_ENV!=='production'||!env.DATABASE_URL)throw Error('Production migration context required');
 const query=sql??neon(env.DATABASE_URL),ddl=await readFile(new URL('../db/migrations/014_short_links.sql',import.meta.url),'utf8');
 try{
  await query.transaction([
   query.query("set local lock_timeout='3000'"),query.query("set local statement_timeout='10000'"),query.query(ddl),
  ]);
  const rows=await query.query("select count(*)::int as constraints from pg_constraint where conrelid='hms_short_links'::regclass and contype in ('p','u')");
  if(rows[0]?.constraints!==2)throw Error('Short-link uniqueness constraints missing');
  console.log('HMS Short Links migration 014 verified. Existing tables unchanged.');
 }catch{throw Error('HMS Short Links migration failed; stop production promotion.');}
}
