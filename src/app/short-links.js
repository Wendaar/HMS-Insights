import {comparisonDestination} from './match-links.js';
import {organizationForId} from './organizations.js';
import {isGameId} from '../domain/game-summary.js';
import {shortLinkStore} from '../infrastructure/short-link-store.js';
import {publicRequestOrigin} from './public-origin.js';

export function shortDestination(row,org,kind,language){
 if(!isGameId(row.game_id)||row.organization.toLowerCase()!==org.id.toLowerCase())throw new TypeError('Foreign fixture');
 const lang=language==='en'?'en':'cs';
 if(kind==='g')return `/game-center/${row.game_id.toLowerCase()}?${new URLSearchParams({org:org.slug,lang})}`;
 if(kind!=='c')throw new TypeError('Invalid link kind');
 return comparisonDestination(org.slug,{...row.scope,gameId:row.game_id},lang);
}
export async function fixtureShortLinks(req,org,game,options={}){
 const env=options.env??process.env,origin=publicRequestOrigin(req,org,env);
 if(game.org!==org.code||!isGameId(game.gameId))throw new TypeError('Foreign fixture');
 const scope={seasonId:game.seasonId,groupId:game.groupId,phaseId:game.phaseId,home:{id:game.home?.id},away:{id:game.away?.id}};
 const row=await (options.shortStore??shortLinkStore(options)).ensure(org.id,game.gameId,scope);
 // Validate persisted scope as well as the verified source before advertising it.
 const gameLink=shortDestination(row,org,'g','cs');
 let compare=null;try{shortDestination(row,org,'c','cs');compare=`${origin}/c/${row.code}`;}catch{}
 if(!gameLink||!/^[A-Za-z0-9_-]{12}$/.test(row.code))throw Error('Invalid stored link');
 return {game:`${origin}/g/${row.code}`,compare};
}
export async function resolveShortLink(req,options={}){
 const {code,kind,lang}=req.query??{};
 if(typeof code!=='string'||!/^[A-Za-z0-9_-]{12}$/.test(code)||!['g','c'].includes(kind))return null;
 const row=await (options.shortStore??shortLinkStore(options)).find(code);
 if(!row)return null;
 const org=organizationForId(row.organization,options.env??process.env);
 if(!org)return null;
 publicRequestOrigin(req,org,options.env??process.env);
 // Relative Location preserves the exact incoming domain. Targets are built
 // from validated UUIDs, never persisted arbitrary URLs or user redirect params.
 return shortDestination(row,org,kind,lang);
}
