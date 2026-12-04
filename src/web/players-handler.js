import {createPlayerIntelligence,playerSecret,PlayerError} from '../app/player-intelligence.js';
import {organizationConfig} from '../app/organizations.js';
import {hasBearerSecret} from '../security/bearer-secret.js';
import {isGameId} from '../domain/game-summary.js';
import {resolvePlayerWidget} from '../app/player-widget.js';
import {playerAccessMode,playerPublicEnabled,hasPlayerOwnerAccess,hasPlayerOwnerBearerAccess} from '../security/player-access.js';
import {playerOwnerSessionCookie,clearPlayerOwnerSessionCookie} from '../security/player-owner-session.js';
import {normalizePlayersPage,playerModuleIds} from '../../public/widgets/definitions.js';
import {PlayerHistoryError} from '../domain/player-history-error.js';
const pending=new Map();let totalPending=0;
export function createPlayersHandler(options={}){
 const env=options.env??process.env,service=options.playerService??createPlayerIntelligence(options);
 return async(req,res)=>{
  res.setHeader('cache-control','no-store');res.setHeader('x-content-type-options','nosniff');
  const q=req.query??{},action=q.action??'profile',fail=(code,error)=>res.status(code).json({error});
  let mode=playerAccessMode(env);
  res.setHeader('vary','Authorization, Cookie');
  if(mode==='off')return fail(404,'Player Universe is disabled.');
  const mutations=['publish','hide','drain','bootstrap','remove-game','refresh-rankings','prepare-achievements','population'],reads=['catalog','profile','search','games','rankings','contexts','breakdown','modules','encounters','directory-contexts','achievements'];
  if(![...mutations,...reads,'access','login','logout'].includes(action))return fail(400,'Unknown player action.');
  const method=mutations.includes(action)||['login','logout'].includes(action)?'POST':'GET';if(req.method!==method){res.setHeader('allow',method);return fail(405,'Method not allowed');}
  let config;try{config=organizationConfig(q.org,env);}catch{return fail(404,'Organization unavailable');}
  mode=playerAccessMode(env,config);const publicDirectory=playerPublicEnabled(env,config);
  const owner=hasPlayerOwnerAccess(req,env,config);
  if(action==='access')return res.status(200).json({mode,authorized:owner,...(publicDirectory?{directory:true}:{})});
  const bearer=hasPlayerOwnerBearerAccess(req,env,config);
  if(['login','logout'].includes(action)){
   const origin=req.headers?.origin;let sameOrigin=false;try{sameOrigin=!!origin&&new URL(origin).host===req.headers.host;}catch{}
   if(req.headers?.['sec-fetch-site']==='cross-site'||origin&&!sameOrigin)return fail(403,'Invalid origin');
   if(mode!=='owner'||action==='login'&&!bearer)return fail(401,'Player Universe owner access required.');
   if(action==='logout'&&!bearer&&(!owner||!sameOrigin))return fail(403,'Same-origin owner logout required.');
   res.setHeader('set-cookie',action==='login'?playerOwnerSessionCookie(config,env.HMS_PLAYER_OWNER_SECRET):clearPlayerOwnerSessionCookie());
   return res.status(200).json({authorized:action==='login',expiresIn:action==='login'?28800:0});
  }
  if(mode==='owner'&&!owner)return fail(401,'Player Universe owner access required.');
  if(owner&&req.headers.origin){try{if(new URL(req.headers.origin).host!==req.headers.host)throw Error();}catch{return fail(403,'Invalid origin');}}
  // Owner reads cannot activate public policy or run broad imports/destructive jobs.
  if(owner&&mutations.includes(action)&&!bearer)return fail(403,'Operator preparation requires explicit owner bearer access.');
  if(owner&&mutations.includes(action)&&!['bootstrap','drain','prepare-achievements','population'].includes(action))return fail(403,'Public publication and destructive actions are disabled in owner mode.');
  const preview=owner||q.preview==='1',protectedRequest=!owner&&(preview||mutations.includes(action));
  if(protectedRequest){
   const secret=playerSecret(config,env);if(!secret||!hasBearerSecret(req,secret))return fail(401,'Organization access required.');
   if(req.headers.origin){try{if(new URL(req.headers.origin).host!==req.headers.host)throw Error();}catch{return fail(403,'Invalid origin');}}
  }
  if((pending.get(config.id)??0)>=12||totalPending>=24){res.setHeader('retry-after','1');return fail(429,'Player service busy; retry shortly.');}
  pending.set(config.id,(pending.get(config.id)??0)+1);totalPending++;
  try{
   if(method==='POST'){
    let b;try{if(Buffer.byteLength(JSON.stringify(req.body??''))>16000)throw Error();b=typeof req.body==='string'?JSON.parse(req.body):req.body;if(!b||Array.isArray(b))throw Error();}catch{return fail(400,'Invalid body');}
    if(action==='population'){if(!owner||!bearer)return fail(403,'Dedicated owner operator access required.');const {preparePlayerPopulation}=await import('../app/player-population.js');return res.status(200).json(await preparePlayerPopulation(config.code,b,options));}
    if(owner){const ids=action==='bootstrap'?b.gameIds:b.playerIds;if(!Array.isArray(ids)||ids.length<1||ids.length>5||new Set(ids).size!==ids.length||ids.some(x=>!isGameId(x))||b.resume===true)return fail(400,'Owner preparation requires 1–5 explicit owned IDs; broad preparation is disabled.');}
    if(['publish','hide'].includes(action)){
     if(!isGameId(b.playerId)||!Number.isSafeInteger(b.revision)||b.revision<0||action==='publish'&&b.publicationApproved!==true||b.portraitAllowed!==undefined&&typeof b.portraitAllowed!=='boolean')return fail(400,'Explicit publication approval and revision required.');
     const saved=await service.repository.updatePublication(config.id,b.playerId.toLowerCase(),{revision:b.revision,public:action==='publish',portraitAllowed:action==='publish'&&b.portraitAllowed===true});
     return saved?res.status(200).json({revision:Number(saved.revision),published:action==='publish'}):fail(409,'Publication changed; reload.');
    }
    if(action==='prepare-achievements')return res.status(200).json(await service.prepareAchievements(config.code,{inventory:b.inventory===true,resume:b.resume===true,playerIds:owner?b.playerIds:null}));
    if(action==='drain')return res.status(200).json(await service.repository.drain(config.id,{limit:5,playerIds:owner?b.playerIds:null}));
    if(action==='bootstrap'){if(b.after&&!isGameId(b.after))throw new TypeError('cursor');return res.status(200).json(await service.repository.bootstrap(config.id,{after:b.after??null,limit:5,gameIds:owner?b.gameIds:null}));}
    if(action==='remove-game'){
     if(!isGameId(b.gameId)||b.verifiedDeletion!==true)return fail(400,'Verified organization deletion must be explicitly confirmed.');
     const removed=await service.repository.removeGame(config.id,b.gameId);
     const aggregation=await service.repository.drain(config.id,{limit:50});
     return res.status(200).json({removed:removed.length,aggregation});
    }
    return res.status(200).json(await service.refreshRankings(config.code,b));
   }
   const input=await resolvePlayerWidget(config,owner?{...q,preview:'1'}:q,req,{...options,playerOwnerAuthorized:owner});
   if((owner||publicDirectory)&&!input._widget)input._widget=normalizePlayersPage({modules:playerModuleIds,achievements:{enabled:true,featured:true,families:['clubs','awards','allstars','games','special']}});
   const data=await service[action==='directory-contexts'?'directoryContexts':action](config.code,input,{preview:owner||preview&&!input._directoryOnlyPublished,owner});
   if(action==='profile'&&input._widget){data.contexts=data.contexts.filter(b=>(!input._siteSeasonIds||input._siteSeasonIds.includes(b.seasonId))&&['competitionId','seasonId','groupId','phaseId','teamId'].every(k=>!input._widget.scope[k]||b[k]===input._widget.scope[k]));data.lockedScope=input._widget.scope;data.modules=input._widget.modules.map(id=>({id,state:id==='rankings'&&!data.scope.seasonId?'unavailable':'lazy'}));}
   return res.status(200).json(data);
  }catch(e){
   if(owner&&bearer&&action==='population'&&e instanceof PlayerHistoryError)return res.status(503).json({error:e.message,code:e.code,...(e.gameId?{gameId:e.gameId}:{}),...(e.sourceStatus?{sourceStatus:e.sourceStatus}:{}),...(e.databaseCode?{databaseCode:e.databaseCode}:{})});
   return fail(e instanceof PlayerError?e.status:e instanceof TypeError?400:503,e instanceof PlayerError?e.message:e instanceof TypeError?'Invalid player or context.':'Player data unavailable.');
  }
  finally{totalPending--;const count=(pending.get(config.id)??1)-1;if(count)pending.set(config.id,count);else pending.delete(config.id);}
 };
}
