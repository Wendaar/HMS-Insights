import {readWidgetLeaders,readWidgetPlayerCard} from '../app/widgets.js';
import {readGameStrip} from '../app/game-strip.js';
import {organizationEntry} from '../app/organizations.js';
import {isGameId} from '../domain/game-summary.js';
import {createPlayersHandler} from './players-handler.js';
export function createWidgetsHandler(options={}){
 return async(req,res)=>{
  res.setHeader('cache-control','no-store');res.setHeader('x-content-type-options','nosniff');
  if(req.method!=='GET'){res.setHeader('allow','GET');return res.status(405).json({error:'Method not allowed'});}
  if(req.query?.action==='player-profile')return createPlayersHandler(options)({...req,query:{...req.query,action:'profile'}},res);
  const q=req.query??{};let org;try{org=organizationEntry(q.org,options.env??process.env);}catch{return res.status(404).json({error:'Neznámá organizace.'});}
  if(q.action&&!['leaders','player-card','game-strip'].includes(q.action)||q.action==='player-card'&&!isGameId(q.playerId))return res.status(400).json({error:'Neplatný požadavek widgetu.'});
  try{
   const reader=q.action==='game-strip'?(options.readGameStrip??readGameStrip):q.action==='player-card'?(options.readPlayerCard??readWidgetPlayerCard):(options.readLeaders??readWidgetLeaders);
   const data=await reader(org.code,q,options);
   if(!data)return res.status(404).json({error:'Hráč není v tomto výběru.'});
   return res.status(200).json(data);
  }catch(e){return res.status(e instanceof TypeError?400:503).json({error:e instanceof TypeError?'Zkontrolujte statistiku a kontext widgetu.':'Statistiky HMS nyní nejsou dostupné. Zkuste načtení znovu.'});}
 };
}
