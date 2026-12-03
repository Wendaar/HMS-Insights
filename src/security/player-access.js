import {hasBearerSecret} from './bearer-secret.js';
import {hasPlayerOwnerSession} from './player-owner-session.js';
// Dedicated owner credential: never inherit a shared organization/Operations code.
export const playerPublicEnabled=(env,org)=>!!org&&(env.HMS_PLAYER_PUBLIC_ORGANIZATIONS??'').split(',').map(x=>x.trim().toUpperCase()).includes(org.code);
export function playerAccessMode(env=process.env,org){
 const mode=env.HMS_PLAYER_ACCESS_MODE??(env.VERCEL_ENV==='production'?'off':'public');
 if(!['off','owner','public'].includes(mode)||mode==='off')return 'off';
 return playerPublicEnabled(env,org)?'public':mode;
}
export function hasPlayerOwnerAccess(req,env,org){
 return hasPlayerOwnerBearerAccess(req,env,org)||playerOwnerEnabled(env,org)&&hasPlayerOwnerSession(req,org,env.HMS_PLAYER_OWNER_SECRET);
}
export function playerOwnerEnabled(env,org){
 const secret=env.HMS_PLAYER_OWNER_SECRET;
 return playerAccessMode(env)==='owner'&&typeof secret==='string'&&secret.length>=32&&
  (env.HMS_PLAYER_OWNER_ORGANIZATIONS??'').split(',').map(x=>x.trim().toUpperCase()).includes(org.code);
}
export function hasPlayerOwnerBearerAccess(req,env,org){
 return playerOwnerEnabled(env,org)&&hasBearerSecret({headers:{authorization:req.headers?.authorization}},env.HMS_PLAYER_OWNER_SECRET);
}
