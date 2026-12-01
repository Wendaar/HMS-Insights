import {createPlayerIntelligence,playerSecret,PlayerError} from '../app/player-intelligence.js';
import {organizationConfig} from '../app/organizations.js';
import {hasBearerSecret} from '../security/bearer-secret.js';
import {isGameId} from '../domain/game-summary.js';
export function createPlayersHandler(options={}){
 const env=options.env??process.env,service=options.playerService??createPlayerIntelligence(options);
 return async(req,res)=>{
  res.setHeader('cache-control','no-store');res.setHeader('x-content-type-options','nosniff');
  const q=req.query??{},action=q.action??'profile',fail=(code,error)=>res.status(code).json({error});
  const mutations=['publish','hide','drain','bootstrap','remove-game','refresh-rankings'],reads=['profile','search','games','rankings','contexts'];
  if(![...mutations,...reads].includes(action))return fail(400,'Unknown player action.');
  const method=mutations.includes(action)?'POST':'GET';if(req.method!==method){res.setHeader('allow',method);return fail(405,'Method not allowed');}
  let config;try{config=organizationConfig(q.org,env);}catch{return fail(404,'Organization unavailable');}
  const preview=q.preview==='1',protectedRequest=preview||mutations.includes(action);
  if(protectedRequest){
   const secret=playerSecret(config,env);if(!secret||!hasBearerSecret(req,secret))return fail(401,'Organization access required.');
   if(req.headers.origin){try{if(new URL(req.headers.origin).host!==req.headers.host)throw Error();}catch{return fail(403,'Invalid origin');}}
  }
  try{
   if(method==='POST'){
    let b;try{if(Buffer.byteLength(JSON.stringify(req.body??''))>16000)throw Error();b=typeof req.body==='string'?JSON.parse(req.body):req.body;if(!b||Array.isArray(b))throw Error();}catch{return fail(400,'Invalid body');}
    if(['publish','hide'].includes(action)){
     if(!isGameId(b.playerId)||!Number.isSafeInteger(b.revision)||b.revision<0||action==='publish'&&b.publicationApproved!==true||b.portraitAllowed!==undefined&&typeof b.portraitAllowed!=='boolean')return fail(400,'Explicit publication approval and revision required.');
     const saved=await service.repository.updatePublication(config.id,b.playerId.toLowerCase(),{revision:b.revision,public:action==='publish',portraitAllowed:action==='publish'&&b.portraitAllowed===true});
     return saved?res.status(200).json({revision:Number(saved.revision),published:action==='publish'}):fail(409,'Publication changed; reload.');
    }
    if(action==='drain')return res.status(200).json(await service.repository.drain(config.id,{limit:5}));
    if(action==='bootstrap'){if(b.after&&!isGameId(b.after))throw new TypeError('cursor');return res.status(200).json(await service.repository.bootstrap(config.id,{after:b.after??null,limit:5}));}
    if(action==='remove-game'){
     if(!isGameId(b.gameId)||b.verifiedDeletion!==true)return fail(400,'Verified organization deletion must be explicitly confirmed.');
     return res.status(200).json({removed:(await service.repository.removeGame(config.id,b.gameId)).length});
    }
    return res.status(200).json(await service.refreshRankings(config.code,b));
   }
   if(action==='contexts'){const p=await service.profile(config.code,q,{preview});return res.status(200).json({schemaVersion:1,items:p.contexts});}
   return res.status(200).json(await service[action](config.code,q,{preview}));
  }catch(e){return fail(e instanceof PlayerError?e.status:e instanceof TypeError?400:503,e instanceof PlayerError?e.message:e instanceof TypeError?'Invalid player or context.':'Player data unavailable.');}
 };
}
