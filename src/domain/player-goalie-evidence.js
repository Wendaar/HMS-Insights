// Preparation only: positive, team-bound canonical events prove participation.
// A roster entry alone never proves play, ice time, a win or a shutout.
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase();
const count=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
export const unverifiedGoalieEvidence=Object.freeze({appearanceKnown:false,appearanceVerified:false,shotsVerified:false,gaVerified:false,winVerified:false,shutoutVerified:false,timeOnIceVerified:false,pimVerified:false,pim:null,attributedSaves:null,attributedGA:null});
// Owner-confirmed HMS rule: a unique flagged keeper is the default for this
// team's otherwise unassigned saves/concessions. Explicit event IDs always win.
export function resolveDefaultGoalieEvents(game,snapshot,flagged){
 if(!Array.isArray(snapshot.events))return snapshot;
 const defaults=new Map();for(const teamId of [game.homeTeamId,game.awayTeamId]){const a=flagged.filter(p=>same(p.teamId,teamId));if(a.length===1)defaults.set(String(teamId).toLowerCase(),a[0]);}
 let saves=0,goals=0,changed=false;
 const events=snapshot.events.map(event=>{
  const key=event.type==='save'?'player':event.type==='goal'?'allowedBy':null;if(!key)return event;
  // An inferred ID must never become an immutable explicit source assignment.
  let e=event;if(e.goalieAttribution==='hms-lineup-default'){const {goalieAttribution,...rest}=e;e={...rest,[key]:{...e[key],id:null,name:null}};changed=true;}
  const side=[game.homeTeamId,game.awayTeamId].find(t=>same(t,e.teamId));if(!side||e[key]?.id)return e;
  const defending=e.type==='save'?side:[game.homeTeamId,game.awayTeamId].find(t=>!same(t,side)),p=defaults.get(String(defending).toLowerCase());if(!p)return e;
  changed=true;if(e.type==='save')saves++;else goals++;
  return {...e,[key]:{...e[key],id:p.id,name:p.name??null},goalieAttribution:'hms-lineup-default'};
 });
 if(!changed)return snapshot;
 const {goalieDefaultAttribution,...rest}=snapshot;
 return {...rest,events,...(saves||goals?{goalieDefaultAttribution:{rule:'hms-lineup-default-v1',saves,goals}}:{})};
}
export function verifiedGoalieFact(f){
 const e=f.evidence??{},proof=['verified-source','synthetic-acceptance'].includes(e.source),appearance=proof&&e.appearanceVerified===true;
 return {...f,saves:appearance&&e.shotsVerified===true?f.saves:null,ga:appearance&&(e.gaVerified===true||e.shotsVerified===true)?f.ga:null,pim:proof&&e.pimVerified===true?f.pim:null};
}
export function canonicalGoalieEvidence(game,snapshot,roster){
 const keepers=roster.filter(p=>p.isGoalie===true),result=Object.fromEntries(keepers.map(p=>[p.id.toLowerCase(),{...unverifiedGoalieEvidence}])),events=snapshot.events;
 if(!Array.isArray(events)||events.length>10000)return result;
 const unique=new Map();for(const e of events){if(typeof e.id!=='string'||!e.id)return result;const signature=JSON.stringify(e);if(unique.has(e.id)&&unique.get(e.id)!==signature)return result;unique.set(e.id,signature);}
 const source=[...unique.values()].map(s=>JSON.parse(s)),teams=[game.homeTeamId,game.awayTeamId];
 for(const p of keepers){
  if(!teams.some(t=>same(t,p.teamId)))continue;
  const saves=source.filter(e=>e.type==='save'&&same(e.teamId,p.teamId)),goals=source.filter(e=>e.type==='goal'&&teams.some(t=>same(t,e.teamId))&&!same(e.teamId,p.teamId));
  const ownSaves=saves.filter(e=>same(e.player?.id,p.id)),ownGA=goals.filter(e=>same(e.allowedBy?.id,p.id));
  const appearance=snapshot.collections?.saves===true&&ownSaves.length>0;
  const conceded=same(p.teamId,game.homeTeamId)?game.awayScore:game.homeScore;
  const allGoals=source.filter(e=>e.type==='goal'),allSaves=source.filter(e=>e.type==='save');
  const goalsComplete=snapshot.collections?.goals===true&&snapshot.scoreWasOverridden!==true&&count(conceded)&&goals.length===conceded&&allGoals.every(e=>teams.some(t=>same(t,e.teamId)))&&[game.homeScore,game.awayScore].every(count)&&allGoals.filter(e=>same(e.teamId,game.homeTeamId)).length===game.homeScore&&allGoals.filter(e=>same(e.teamId,game.awayTeamId)).length===game.awayScore;
  const teamKeepers=keepers.filter(k=>same(k.teamId,p.teamId));
  const expectedSaves=same(p.teamId,game.homeTeamId)?game.homeSaves:game.awaySaves;
  const savesComplete=snapshot.collections?.saves===true&&allSaves.every(e=>teams.some(t=>same(t,e.teamId)))&&saves.every(e=>teamKeepers.some(k=>same(k.id,e.player?.id)))&&(!count(expectedSaves)||saves.length===expectedSaves);
  const gaVerified=appearance&&goalsComplete&&goals.every(e=>teamKeepers.some(k=>same(k.id,e.allowedBy?.id)));
  const shots=appearance&&goalsComplete&&savesComplete&&goals.every(e=>teamKeepers.some(k=>same(k.id,e.allowedBy?.id)));
  const active=teamKeepers.filter(k=>saves.some(e=>same(e.player?.id,k.id)));
  const sole=snapshot.goalieRosterVerified===true&&appearance&&active.length===1&&savesComplete&&goalsComplete&&goals.every(e=>same(e.allowedBy?.id,p.id));
  const penalties=source.filter(e=>e.type==='penalty'&&same(e.teamId,p.teamId)),pimKnown=snapshot.collections?.penalties===true&&penalties.every(e=>typeof e.player?.id==='string'&&count(e.penaltyMinutes));
  const appearanceKnown=savesComplete;
  result[p.id.toLowerCase()]={appearanceKnown,appearanceVerified:!!appearance,shotsVerified:!!shots,gaVerified:!!gaVerified,winVerified:!!sole,shutoutVerified:!!sole,timeOnIceVerified:false,attributedSaves:shots?ownSaves.length:null,attributedGA:gaVerified?ownGA.length:null,pimVerified:pimKnown,pim:pimKnown?penalties.filter(e=>same(e.player?.id,p.id)).reduce((n,e)=>n+e.penaltyMinutes,0):null};
 }
 return result;
}
