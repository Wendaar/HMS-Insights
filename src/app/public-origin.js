import {PUBLIC_ORIGINS} from '../../public/public-output.js';
import {organizationRegistry} from './organizations.js';

// Shared production hosts serve every organisation. Custom hosts are bound to
// the existing organisation registry; never trust Forwarded/Origin headers.
export function organizationOrigins(org,env=process.env){
 const entry=organizationRegistry(env).find(o=>o.code===org.code);
 if(!entry)throw new TypeError('Unknown organization');
 return [...PUBLIC_ORIGINS,...(entry.publicOrigins??[])];
}
export function publicRequestOrigin(req,org,env=process.env){
 const host=req.headers?.host;
 if(typeof host!=='string'||!/^[a-z0-9.-]+(?::\d+)?$/i.test(host))throw new TypeError('Invalid public host');
 const origin=`https://${host.toLowerCase()}`;
 if(organizationOrigins(org,env).includes(origin))return origin;
 const previews=[env.VERCEL_BRANCH_URL,env.VERCEL_URL];
 if(env.VERCEL_ENV==='preview'&&previews.some(preview=>/^[a-z0-9-]+\.vercel\.app$/i.test(preview??'')&&origin===`https://${preview.toLowerCase()}`))return origin;
 if(env.VERCEL_ENV!=='production'&&/^(localhost|127\.0\.0\.1):\d+$/.test(host))return `http://${host}`;
 throw new TypeError('Host not available for organization');
}
