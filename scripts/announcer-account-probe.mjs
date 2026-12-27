import {createElevenLabs} from '../src/app/elevenlabs.js';
export async function announcerAccountProbe(){
  if(process.env.VERCEL_ENV!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!=='codex/arena-show-v2-2')throw Error('Announcer probe requires its isolated Preview branch.');
  const result=await createElevenLabs().inspect();
  // Only allowlisted model/quota/voice metadata. Never print the API key,
  // request headers, account profile, provider error body or contact details.
  console.log('ANNOUNCER_ACCOUNT_PROBE '+JSON.stringify({...result,paidRequests:0}));return result;
}
