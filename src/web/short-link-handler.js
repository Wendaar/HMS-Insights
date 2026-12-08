import {resolveShortLink} from '../app/short-links.js';
export function createShortLinkHandler(options={}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
  if(!['GET','HEAD'].includes(req.method)){res.setHeader('Allow','GET, HEAD');return res.status(405).send('Read only');}
  try{
   const target=await resolveShortLink(req,options);
   if(!target)return res.status(404).send('Link not found');
   res.setHeader('Location',target);return res.status(302).send('');
  }catch(e){return res.status(e instanceof TypeError?404:503).send(e instanceof TypeError?'Link not found':'Link temporarily unavailable');}
 };
}
