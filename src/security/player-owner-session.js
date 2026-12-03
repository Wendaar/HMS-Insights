import {createHmac,timingSafeEqual} from 'node:crypto';
// Dedicated capability, not the Operations/admin session. No session DB or writes.
export const PLAYER_OWNER_SESSION_SECONDS=8*60*60;
const cookieName='__Secure-hms_player_owner';
const sign=(payload,secret)=>createHmac('sha256',secret).update('hms-player-owner-session-v1:'+payload).digest('base64url');
export function playerOwnerSessionCookie(org,secret,now=Date.now()){
 const iat=Math.floor(now/1000),payload=Buffer.from(JSON.stringify({v:1,org:org.code,organizationId:org.id,iat,exp:iat+PLAYER_OWNER_SESSION_SECONDS})).toString('base64url');
 return `${cookieName}=${payload}.${sign(payload,secret)}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${PLAYER_OWNER_SESSION_SECONDS}`;
}
export const clearPlayerOwnerSessionCookie=()=>`${cookieName}=; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
export function hasPlayerOwnerSession(req,org,secret,now=Date.now()){
 if(typeof secret!=='string'||secret.length<32)return false;
 const cookies=typeof req.headers?.cookie==='string'?req.headers.cookie:'',values=cookies.split(';').map(s=>s.trim()).filter(s=>s.startsWith(cookieName+'='));
 if(values.length!==1)return false;
 const value=values[0].slice(cookieName.length+1);if(value.length>1024||!/^[-\w]+\.[-\w]+$/.test(value))return false;
 const [payload,supplied]=value.split('.'),expected=sign(payload,secret);
 if(supplied.length!==expected.length||!timingSafeEqual(Buffer.from(supplied),Buffer.from(expected)))return false;
 try{const p=JSON.parse(Buffer.from(payload,'base64url').toString('utf8')),time=Math.floor(now/1000);return p.v===1&&p.org===org.code&&p.organizationId===org.id&&Number.isSafeInteger(p.iat)&&Number.isSafeInteger(p.exp)&&p.iat<=time&&p.exp===p.iat+PLAYER_OWNER_SESSION_SECONDS&&p.exp>time;}catch{return false;}
}
