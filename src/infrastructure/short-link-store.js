import {randomBytes} from 'node:crypto';
import {neon} from '@neondatabase/serverless';
export function shortLinkStore({env=process.env,sql,randomCode=()=>randomBytes(9).toString('base64url')}={}){
 const query=(text,args,signal=AbortSignal.timeout(1500))=>{
  if(!sql&&!env.DATABASE_URL)throw Error('Short links unavailable');
  return (sql??neon(env.DATABASE_URL)).query(text,args,{fetchOptions:{signal}});
 };
 return {
  async find(code){return (await query('select * from hms_short_links where code=$1',[code]))[0]??null;},
  async ensure(organization,game,scope){
   const signal=AbortSignal.timeout(1500);
   const args=[organization,game];
   const existing=(await query('select * from hms_short_links where organization=$1::uuid and game_id=$2::uuid',args,signal))[0];
   if(existing)return existing;
   for(let attempt=0;attempt<5;attempt++){
    const code=randomCode();if(!/^[A-Za-z0-9_-]{12}$/.test(code))throw Error('Invalid short code');
    const row=(await query(`insert into hms_short_links(code,organization,game_id,scope) values($1,$2::uuid,$3::uuid,$4::jsonb) on conflict do nothing returning *`,[code,...args,JSON.stringify(scope)],signal))[0];
    if(row)return row;
    const concurrent=(await query('select * from hms_short_links where organization=$1::uuid and game_id=$2::uuid',args,signal))[0];
    if(concurrent)return concurrent;
   }
   throw Error('Short code collision limit');
  }
 };
}
