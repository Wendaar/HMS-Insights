import {hasBearerSecret} from './bearer-secret.js';
// Dedicated owner credential: never inherit a shared organization/Operations code.
export function playerAccessMode(env=process.env){
 const mode=env.HMS_PLAYER_ACCESS_MODE??(env.VERCEL_ENV==='production'?'off':'public');
 return ['off','owner','public'].includes(mode)?mode:'off';
}
export function hasPlayerOwnerAccess(req,env,org){
 const secret=env.HMS_PLAYER_OWNER_SECRET;
 return playerAccessMode(env)==='owner'&&typeof secret==='string'&&secret.length>=32&&
  (env.HMS_PLAYER_OWNER_ORGANIZATIONS??'').split(',').map(x=>x.trim().toUpperCase()).includes(org.code)&&
  hasBearerSecret({headers:{authorization:req.headers?.authorization}},secret);
}
