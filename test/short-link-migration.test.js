import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {migrateShortLinks} from '../scripts/migrate-short-links.mjs';
test('release migration is additive, repeatable and verifies global/fixture uniqueness',async()=>{
 const pg=new PGlite();await pg.exec('create table existing_release_fixture(id int); insert into existing_release_fixture values(42)');
 const sql={query(text,args){return {text,args,then(ok,fail){return pg.query(text,args).then(r=>r.rows).then(ok,fail);}};},transaction(statements){return pg.transaction(async tx=>{for(const s of statements)await tx.query(s.text,s.args);});}};
 try{
  await assert.rejects(migrateShortLinks({env:{VERCEL_ENV:'preview',DATABASE_URL:'test'},sql}));
  for(let n=0;n<2;n++)await migrateShortLinks({env:{VERCEL_ENV:'production',DATABASE_URL:'test'},sql});
  assert.equal((await pg.query('select id from existing_release_fixture')).rows[0].id,42);
  assert.equal((await pg.query('select count(*)::int as n from hms_short_links')).rows[0].n,0);
 }finally{await pg.close();}
});
