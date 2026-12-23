// Bounded read-only final smoke for the approved release, no imports/preparation.
import assert from 'node:assert/strict';
import {createPlayerIntelligence} from '../src/app/player-intelligence.js';
import {achievementRepository} from '../src/infrastructure/player-achievements-repository.js';
import {recordedPlayerFact} from '../src/domain/player-recorded-fact.js';
import {playerRecordedFactSQL} from '../src/infrastructure/player-recorded-fact.js';
export async function verifyRecordedProfiles(config,{sql,env,emit=console.log}){
 const people=await sql.query(`select player_id::text,role from (select distinct f.player_id,f.role,row_number() over(partition by f.role order by f.player_id) n from player_intelligence_facts f where f.organization_id=$1::uuid group by f.player_id,f.role) p where n<=2 union select distinct player_id::text,role from player_intelligence_facts where organization_id=$1::uuid and player_id in('f4f5d9c6-b405-4b68-b366-53dcb40d2900'::uuid,'165b9433-e2a6-4cdc-ab62-0de8423e12d9'::uuid)`,[config.id]);
 const service=createPlayerIntelligence({sql,env,fetchImpl:async()=>{throw Error('Verification cannot fetch HMS');}}),ach=achievementRepository({sql,env});
 for(const p of people){
  const input={playerId:p.player_id,role:p.role,range:'career'},profile=await service.profile(config.code,input,{preview:true}),games=await service.games(config.code,{...input,limit:50},{preview:true}),modules=await service.modules(config.code,{...input,ids:'form,milestones,records,development,fair-play,opponents,hockey-world,scoring-dna,goal-target,special-teams'},{preview:true}),hall=await ach.read(config.id,p.player_id,{role:p.role,range:'career'},{preview:true});
  assert.equal(profile.freshness.stale,false);assert.equal(modules.freshness.stale,false);assert.equal(modules.generation,profile.generation);assert.equal(games.generation,profile.generation);assert.ok(hall?.projection);assert.equal(hall.stale,false);
  const rows=await sql.query(`select f.game_id,${playerRecordedFactSQL} fact from player_intelligence_facts f join games g on f.organization_id=g.organization_id and f.game_id=g.game_id where f.organization_id=$1::uuid and f.player_id=$2::uuid and f.role=$3 order by f.played_on,f.game_id limit 20001`,[config.id,p.player_id,p.role]);assert.ok(rows.length<=20000);
  const facts=rows.map(r=>({...r,fact:recordedPlayerFact(r.fact,p.role)}));assert.equal(profile.overview.appearances.value,new Set(rows.map(r=>r.game_id)).size);
  const totals={};for(const key of [...(p.role==='goalie'?['saves','ga']:['goals','assists']),'pim','stars']){const values=facts.map(r=>key==='stars'?(r.fact.evidence?.starsVerified===true?r.fact.evidence.stars:null):r.fact[key]).filter(Number.isFinite);totals[key]=values.length?values.reduce((a,b)=>a+b,0):null;assert.ok(totals[key]===null?profile.overview[key].value===null:Math.abs(totals[key]-profile.overview[key].value)<1e-6);}
  assert.ok(totals.pim===null?modules.modules['fair-play'].pim===null:Math.abs(totals.pim-modules.modules['fair-play'].pim)<1e-6);
  for(const g of games.items){const f=facts.find(r=>r.game_id===g.gameId)?.fact;assert.ok(f);for(const k of ['saves','ga','pim'])assert.equal(g[k],f[k]??null);assert.equal(g.stars,f.evidence?.starsVerified===true?f.evidence.stars:null);}
  for(const milestone of modules.modules.milestones.items){const family=hall.projection.families.find(f=>f.id===milestone.metric);if(family)assert.equal(family.value,milestone.value);}
  if(p.role==='goalie'&&totals.saves!==null&&totals.ga!==null&&totals.saves+totals.ga>0)assert.ok(Math.abs(profile.overview.savePercentage.value-100*totals.saves/(totals.saves+totals.ga))<1e-8);
  emit('HMS_RECORDED_PROFILE_VERIFIED '+JSON.stringify({org:config.code,playerId:p.player_id,role:p.role,games:rows.length,...totals,savePercentage:profile.overview.savePercentage?.value??null,modules:10,hall:true}));
 }
 const exceptions=await sql.query(`select x->>'reason' reason,count(*)::int occurrences,count(distinct g.game_id)::int games from hms_tool_instances rs join games g on rs.organization=g.organization_id::text and rs.slug='recorded-source-'||g.game_id::text cross join lateral jsonb_array_elements(coalesce(rs.draft->'exceptions','[]')) x where rs.tool='player-preparation' and g.organization_id=$1::uuid group by x->>'reason' order by reason`,[config.id]);
 emit('HMS_RECORDED_SOURCE_EXCEPTIONS '+JSON.stringify({org:config.code,exceptions}));return {profiles:people.length};
}
