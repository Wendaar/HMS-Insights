import {createPlayerIntelligence,playerSecret,PlayerError} from '../app/player-intelligence.js';
import {organizationConfig} from '../app/organizations.js';
import {hasBearerSecret} from '../security/bearer-secret.js';
import {isGameId} from '../domain/game-summary.js';
import {resolvePlayerWidget} from '../app/player-widget.js';
const pending=new Map();let totalPending=0;
export function createPlayersHandler(options={}){
 const env=options.env??process.env,service=options.playerService??createPlayerIntelligence(options);
 return async(req,res)=>{
  res.setHeader('cache-control','no-store');res.setHeader('x-content-type-options','nosniff');
  const q=req.query??{},action=q.action??'profile',fail=(code,error)=>res.status(code).json({error});
  const mutations=['publish','hide','drain','bootstrap','remove-game','refresh-rankings','prepare-achievements'],reads=['profile','search','games','rankings','contexts','breakdown','modules','encounters','directory-contexts','achievements'];
  if(![...mutations,...reads].includes(action))return fail(400,'Unknown player action.');
  const method=mutations.includes(action)?'POST':'GET';if(req.method!==method){res.setHeader('allow',method);return fail(405,'Method not allowed');}
  let config;try{config=organizationConfig(q.org,env);}catch{return fail(404,'Organization unavailable');}
  const preview=q.preview==='1',protectedRequest=preview||mutations.includes(action);
  if(protectedRequest){
   const secret=playerSecret(config,env);if(!secret||!hasBearerSecret(req,secret))return fail(401,'Organization access required.');
   if(req.headers.origin){try{if(new URL(req.headers.origin).host!==req.headers.host)throw Error();}catch{return fail(403,'Invalid origin');}}
  }
  if((pending.get(config.id)??0)>=12||totalPending>=24){res.setHeader('retry-after','1');return fail(429,'Player service busy; retry shortly.');}
  pending.set(config.id,(pending.get(config.id)??0)+1);totalPending++;
  try{
   if(method==='POST'){
    let b;try{if(Buffer.byteLength(JSON.stringify(req.body??''))>16000)throw Error();b=typeof req.body==='string'?JSON.parse(req.body):req.body;if(!b||Array.isArray(b))throw Error();}catch{return fail(400,'Invalid body');}
    if(['publish','hide'].includes(action)){
     if(!isGameId(b.playerId)||!Number.isSafeInteger(b.revision)||b.revision<0||action==='publish'&&b.publicationApproved!==true||b.portraitAllowed!==undefined&&typeof b.portraitAllowed!=='boolean')return fail(400,'Explicit publication approval and revision required.');
     const saved=await service.repository.updatePublication(config.id,b.playerId.toLowerCase(),{revision:b.revision,public:action==='publish',portraitAllowed:action==='publish'&&b.portraitAllowed===true});
     return saved?res.status(200).json({revision:Number(saved.revision),published:action==='publish'}):fail(409,'Publication changed; reload.');
    }
    if(action==='prepare-achievements')return res.status(200).json(await service.prepareAchievements(config.code,{inventory:b.inventory===true,resume:b.resume===true}));
    if(action==='drain')return res.status(200).json(await service.repository.drain(config.id,{limit:5}));
    if(action==='bootstrap'){if(b.after&&!isGameId(b.after))throw new TypeError('cursor');return res.status(200).json(await service.repository.bootstrap(config.id,{after:b.after??null,limit:5}));}
    if(action==='remove-game'){
     if(!isGameId(b.gameId)||b.verifiedDeletion!==true)return fail(400,'Verified organization deletion must be explicitly confirmed.');
     const removed=await service.repository.removeGame(config.id,b.gameId);
     const aggregation=await service.repository.drain(config.id,{limit:50});
     return res.status(200).json({removed:removed.length,aggregation});
    }
    return res.status(200).json(await service.refreshRankings(config.code,b));
   }
   const input=await resolvePlayerWidget(config,q,req,options);
   const data=await service[action==='directory-contexts'?'directoryContexts':action](config.code,input,{preview:preview&&!input._directoryOnlyPublished});
   if(action==='profile'&&input._widget){data.contexts=data.contexts.filter(b=>(!input._siteSeasonIds||input._siteSeasonIds.includes(b.seasonId))&&['competitionId','seasonId','groupId','phaseId','teamId'].every(k=>!input._widget.scope[k]||b[k]===input._widget.scope[k]));data.lockedScope=input._widget.scope;data.modules=input._widget.modules.map(id=>({id,state:id==='rankings'&&!data.scope.seasonId?'unavailable':'lazy'}));}
   return res.status(200).json(data);
  }catch(e){return fail(e instanceof PlayerError?e.status:e instanceof TypeError?400:503,e instanceof PlayerError?e.message:e instanceof TypeError?'Invalid player or context.':'Player data unavailable.');}
  finally{totalPending--;const count=(pending.get(config.id)??1)-1;if(count)pending.set(config.id,count);else pending.delete(config.id);}
 };
}
