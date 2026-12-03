import test from 'node:test';import assert from 'node:assert/strict';
import {packPlayerProjections,restoredProjectionSQL} from '../src/infrastructure/player-projection-payload.js';import {PGlite} from '@electric-sql/pglite';
test('transport templates reconstruct exact PostgreSQL projections across different, missing and null scopes',async()=>{
 const body={coverage:{complete:false},bins:Array.from({length:100},(_,i)=>({label:'recorded-'+i,value:i,known:true}))},contexts=Array.from({length:24},(_,i)=>({key:String(i),projection:{...body,scope:{range:i%2?'career':'season',teamId:'team-'+i}}}));contexts.push({key:'different',projection:{...body,bins:[],scope:{role:'goalie'}}},{key:'absent',projection:body},{key:'null',projection:{...body,scope:null}});
 const packed=packPlayerProjections(contexts);assert.equal(packed.templates.length,2);assert.ok(JSON.stringify(packed).length<JSON.stringify(contexts).length/10);
 const pg=new PGlite();try{const result=await pg.query(`select c->>'key' key,${restoredProjectionSQL('$1')} projection from jsonb_array_elements($1::jsonb->'contexts') c`,[JSON.stringify(packed)]);assert.deepEqual(result.rows,JSON.parse(JSON.stringify(contexts)));}finally{await pg.close();}
});
