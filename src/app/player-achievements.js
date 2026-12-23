import {achievementRepository} from '../infrastructure/player-achievements-repository.js';
import {achievementVersion} from '../domain/player-achievements.js';
import {playerScope} from '../domain/player-intelligence.js';
import {isGameId} from '../domain/game-summary.js';
import {organizationConfig} from './organizations.js';
import {PlayerError} from './player-intelligence.js';
export function achievementService(options={}){
 const repository=options.achievementRepository??achievementRepository(options);
 const filter=(p,config)=>{
  const families=p.families.filter(f=>config.families.includes(f.category)),ids=new Set(families.map(f=>f.id));
  return {...p,families,featured:config.featured?p.featured.filter(f=>ids.has(f.id)):[],next:p.next.filter(id=>ids.has(id)),counts:Object.fromEntries(Object.entries(p.counts).map(([k,v])=>[k,k==='next'?p.next.filter(id=>ids.has(id)).length:config.families.includes(k)?v:null]))};
 };
 return {repository,async read(org,input,{preview=false}={}){
  const config=organizationConfig(org,options.env??process.env),settings=input._widget?.achievements;
  if(!settings?.enabled)throw new PlayerError(404,'Achievements are not enabled.');
  if(!isGameId(input.playerId))throw new TypeError('Player');
  const player=input.playerId.toLowerCase(),scope=playerScope(input),limit=Number(input.limit??20),offset=Number(input.offset??0),id=input.achievementId;
  if(!Number.isInteger(limit)||limit<1||limit>50||!Number.isInteger(offset)||offset<0||offset>20000||id!==undefined&&!/^[a-zA-Z0-9_-]{1,120}$/.test(id))throw new TypeError('Achievement page');
  const row=await repository.read(config.id,player,scope,{preview});
  if(!row)throw new PlayerError(404,'Player is not published.');
  if(!row.projection)return {schemaVersion:1,modelVersion:achievementVersion,state:'pending',scope,featured:[],families:[],next:[],counts:{},sourceStates:{awards:'unavailable',allstars:'pending'}};
  const projection=filter(row.projection,settings),result={...projection,state:'prepared',generation:Number(row.generation),asOf:row.prepared_at,freshness:{stale:row.stale===true}};
  if(id){const family=projection.families.find(f=>f.id===id);if(!family)throw new PlayerError(404,'Achievement unavailable.');const events=family.category==='games'?await repository.evidence(config.id,player,scope,id,{generation:row.generation,offset,limit,preview}):[];result.detail={...family,occurrences:events.slice(0,limit).map(r=>r.projection),nextOffset:events.length>limit?offset+limit:null};delete result.families;delete result.next;}
  if(Buffer.byteLength(JSON.stringify(result))>60000)throw new PlayerError(503,'Achievement payload bound.');
  return result;
 }};
}
