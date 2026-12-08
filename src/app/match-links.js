import {isGameId} from '../domain/game-summary.js';
import {publicOutputUrl,PUBLIC_ORIGIN} from '../../public/public-output.js';
// New pregame routes must stay on the preview that actually contains them.
// Only server-owned Vercel deployment metadata can override the public origin.
function previewOrigin(env){
 const host=env.VERCEL_BRANCH_URL||env.VERCEL_URL;
 return env.VERCEL_ENV==='preview'&&/^[a-z0-9-]+\.vercel\.app$/i.test(host??'')?`https://${host}`:PUBLIC_ORIGIN;
}
export function matchLinks(org,game,{env=process.env,publicOrigin}={}){
 if(!/^[a-z][a-z0-9-]{1,39}$/.test(org)||!isGameId(game.gameId))throw new TypeError('Invalid fixture link');
 const path=`/game-center/${game.gameId.toLowerCase()}`;
 const scoped=[game.seasonId,game.groupId,game.phaseId,game.home?.id,game.away?.id].every(isGameId)&&game.home.id.toLowerCase()!==game.away.id.toLowerCase();
 const origin=publicOrigin??previewOrigin(env);
 return {game:new URL(path,origin).href,compare:scoped?(publicOrigin?new URL(comparisonDestination(org,game),origin).href:publicOutputUrl(comparisonDestination(org,game))):null,report:publicOrigin?new URL('/game-center/'+game.gameId,origin).href:publicOutputUrl('/game-center/'+game.gameId)};
}
export function comparisonDestination(org,game,language='cs'){
 const ids=[game.seasonId,game.groupId,game.phaseId,game.home?.id,game.away?.id];
 if(!ids.every(isGameId)||ids[3].toLowerCase()===ids[4].toLowerCase())throw new TypeError('Comparison scope unavailable');
 const q=new URLSearchParams({lang:language==='en'?'en':'cs',seasonId:ids[0].toLowerCase(),groupId:ids[1].toLowerCase(),phaseId:ids[2].toLowerCase(),left:ids[3].toLowerCase(),right:ids[4].toLowerCase()});
 return `/team-comparison/${org}?${q}`;
}
