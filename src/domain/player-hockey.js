import {reviewedVenue,venueRegistryVersion} from './venue-registry.js';
import {sportingImage} from '../../public/game-report-media.js';
import {SHOT_ZONES,NET_ZONES,publicGoalDetails,recordedSituation} from './goal-details.js';
import {isGameId} from './game-summary.js';
import {verifiedGoalieFact} from './player-goalie-evidence.js';

export const hockeyVersion='player-hockey-feedback-01.1';
export const hockeyModules=['hockey-world','scoring-dna','goal-target','special-teams'];
const situations=['EV','PP','SH','OTHER','UNKNOWN'];
const number=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
const sum=(a,k)=>a.reduce((n,x)=>n+(number(x[k])??0),0);
const strict=(a,k)=>a.length&&a.every(x=>number(x[k])!==null)?sum(a,k):null;
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase();
// Background-only canonical aggregation. No geocoder, imports, or source requests.
export function calculateHockey(rows,scope){
 const venues=new Map(),seenGames=new Set(),goalie=scope.role==='goalie';let missingVenue=0,knownCollections=0,eligibleGames=0,expected=0,expectedKnown=0,unattributed=0,eventCount=0;
 const buckets=Object.fromEntries(['ALL',...situations].map(s=>[s,{events:0,origin:Object.fromEntries(SHOT_ZONES.map(z=>[z.code,0])),target:Object.fromEntries(NET_ZONES.map(z=>[z.code,0]))}]));
 for(const r of rows){
  if(seenGames.has(r.game_id))throw new Error('Duplicate canonical hockey game');seenGames.add(r.game_id);
  const f=goalie?verifiedGoalieFact(r.fact??{}):r.fact??{},snapshot=r.event_snapshot??{},e=f.evidence??{},proof=['verified-source','synthetic-acceptance'].includes(e.source),appearance=!goalie||proof&&e.appearanceVerified===true;
  if(appearance)eligibleGames++;
  const stats={goals:number(f.goals),assists:number(f.assists),points:number(f.goals)!==null&&number(f.assists)!==null?f.goals+f.assists:null,saves:goalie&&appearance&&e.shotsVerified===true?number(f.saves):null,ga:goalie&&appearance?number(f.ga):null};
  const venueId=isGameId(r.venue_id)?r.venue_id.toLowerCase():null;
  if(!venueId)missingVenue++;else{
   if(!venues.has(venueId))venues.set(venueId,{venueId,name:String(r.venue_name??'').slice(0,160)||venueId,games:[],synthetic:snapshot.acceptanceFixture===true});
   const venue=venues.get(venueId),m=snapshot.acceptanceFixture===true&&snapshot.reviewedVenue?.source==='owner-approved-demo-venue'&&snapshot.reviewedVenue.venueId===venueId?snapshot.reviewedVenue:null;if(m){venue.location=String(m.location??'').slice(0,200)||null;venue.city=typeof m.city==='string'?m.city.slice(0,100):null;const c=m.coordinates;venue.coordinates=m.coordinatesVerified===true&&['https://icearena.cz/katerinky/kontakt/','https://www.icerink.cz/js/map.php'].includes(m.coordinateSource)&&Number.isFinite(c?.latitude)&&Math.abs(c.latitude)<=85&&Number.isFinite(c?.longitude)&&Math.abs(c.longitude)<=180?{latitude:c.latitude,longitude:c.longitude}:null;venue.coordinateSource=venue.coordinates?m.coordinateSource:null;}venue.name=String(r.venue_name??venue.name).slice(0,160);venue.logoUrl=sportingImage(r.venue_logo_url)??venue.logoUrl??null;venue.synthetic&&=snapshot.acceptanceFixture===true;
   const reviewed=reviewedVenue(r.organization_id,venueId);if(reviewed){venue.location=reviewed.location;venue.city=reviewed.city;venue.coordinates=reviewed.coordinates;venue.coordinateSource=reviewed.coordinateSource;venue.siteId=reviewed.siteId;venue.siteName=reviewed.name;venue.surface=reviewed.surface??null;venue.registryVersion=reviewed.registryVersion;}
   venue.games.push({...stats,appearance,result:['WIN','DRAW','LOSS'].includes(f.result)?f.result:null});
  }
  const total=number(goalie?f.ga:f.goals);if(total!==null&&appearance){expected+=total;expectedKnown++;}
  if(snapshot.collections?.goals!==true||!Array.isArray(snapshot.events))continue;knownCollections++;
  if(!appearance){unattributed++;continue;}
  const source=snapshot.events;if(!Array.isArray(source))continue;
  if(source.length>10000||snapshot.sourceEventCount>10000)throw new RangeError('Game event bound');
  const seen=new Map();
  for(const event of source){
   if(event.type!=='goal')continue;
   // A goalie must be explicitly named on the conceded event, on the opposing team.
   const eligible=goalie?same(event.allowedBy?.id,r.player_id)&&event.teamId&&!same(event.teamId,r.team_id)&&(!isGameId(f.opponentId)||same(event.teamId,f.opponentId)):same(event.player?.id,r.player_id)&&same(event.teamId,r.team_id);
   if(!eligible)continue;
   if(typeof event.id!=='string'||!event.id)continue;
   const signature=JSON.stringify(event);if(seen.has(event.id)){if(seen.get(event.id)!==signature)throw new Error('Conflicting canonical event');continue;}seen.set(event.id,signature);
   eventCount++;if(eventCount>200000)throw new RangeError('Player goal event bound');
   const details=publicGoalDetails(event.details),s=recordedSituation(event).code;
   for(const key of ['ALL',s]){const b=buckets[key];b.events++;if(details.shotZone.code)b.origin[details.shotZone.code]++;if(details.netZone.code)b.target[details.netZone.code]++;}
  }
 }
 if(venues.size>100)throw new RangeError('Player venue bound');
 const items=[...venues.values()].map(v=>{const a=v.games,results=a.filter(x=>x.result),qualifying=a.filter(x=>x.points!==null),verified=a.filter(x=>x.appearance);return {siteId:v.siteId??null,siteName:v.siteName??null,surface:v.surface??null,registryVersion:v.registryVersion??null,venueId:v.venueId,name:v.name,logoUrl:v.logoUrl??null,locationState:v.coordinates?'verified':'unmapped',synthetic:v.synthetic,observed:a.length,verifiedAppearances:goalie?(verified.length||null):a.length,goals:goalie?null:strict(a,'goals'),assists:goalie?null:strict(a,'assists'),points:goalie?null:strict(a,'points'),saves:goalie?strict(a,'saves'):null,ga:goalie?strict(a,'ga'):null,qualifying:goalie?0:qualifying.length,pointsPerGame:!goalie&&qualifying.length?sum(qualifying,'points')/qualifying.length:null,wins:results.filter(x=>x.result==='WIN').length,draws:results.filter(x=>x.result==='DRAW').length,losses:results.filter(x=>x.result==='LOSS').length,resultKnown:results.length,winPercentage:results.length?100*results.filter(x=>x.result==='WIN').length/results.length:null,location:v.location??null,city:v.city??null,coordinates:v.coordinates??null,coordinateSource:v.coordinateSource??null,provenance:'canonical-game-venue-id'};}).sort((a,b)=>b.observed-a.observed||a.venueId.localeCompare(b.venueId));
 // Physical sites merge known surfaces only; unmatched venues stay distinct and unmapped.
 const sites=[...new Set(items.map(v=>v.siteId??v.venueId))].map(siteId=>{const surfaces=items.filter(v=>(v.siteId??v.venueId)===siteId),first=surfaces[0],n=k=>surfaces.reduce((s,v)=>s+v[k],0),strict=k=>surfaces.every(v=>v[k]!==null)?n(k):null,qualifying=n('qualifying'),results=n('resultKnown');return {...first,venueId:first.venueId,siteId:first.siteId,name:first.siteName??first.name,surfaces,observed:n('observed'),verifiedAppearances:strict('verifiedAppearances'),goals:strict('goals'),assists:strict('assists'),points:strict('points'),saves:strict('saves'),ga:strict('ga'),qualifying,pointsPerGame:qualifying?surfaces.reduce((s,v)=>s+(v.pointsPerGame??0)*v.qualifying,0)/qualifying:null,wins:n('wins'),draws:n('draws'),losses:n('losses'),resultKnown:results,winPercentage:results?100*n('wins')/results:null};}).sort((a,b)=>b.observed-a.observed||a.venueId.localeCompare(b.venueId));
 const coverage={observed:rows.length,knownCollections,unavailableCollections:rows.length-knownCollections,eligibleGames,unattributedGoalieObservations:unattributed,includedEvents:eventCount,canonicalGoals:expectedKnown?expected:null,canonicalGoalGames:expectedKnown,missingSourceEvents:expectedKnown?Math.max(0,expected-eventCount):null,excessSourceEvents:expectedKnown?Math.max(0,eventCount-expected):null,complete:false};
 const available=knownCollections>0&&(!goalie||eligibleGames>0&&(eventCount>0||expectedKnown>0&&expected===0));
 const map=(field,catalog)=>({modelVersion:hockeyVersion,available,role:scope.role,coverage,convention:'HMS source categories; no verified shooter/goalie perspective or orientation flip',zones:catalog.map(z=>({code:z.code,en:z.name,cs:z.label})),filters:Object.fromEntries(Object.entries(buckets).map(([s,b])=>{const counts=b[field],classified=Object.values(counts).reduce((a,b)=>a+b,0);return [s,{events:b.events,counts,classified,unknown:b.events-classified,top:classified?Object.keys(counts).find(k=>counts[k]===Math.max(...Object.values(counts))):null}];}))});
 return {'hockey-world':{modelVersion:hockeyVersion,role:scope.role,observed:rows.length,verifiedAppearances:goalie?(eligibleGames||null):eligibleGames,distinctSites:sites.filter(s=>s.siteId&&s.coordinates).length,sites,registryVersion:venueRegistryVersion,distinctVenues:items.length,unknownVenueGames:missingVenue,knownCities:items.some(v=>v.city)?new Set(items.map(v=>v.city).filter(Boolean)).size:null,knownCityVenues:items.filter(v=>v.city).length,mappedVenues:items.filter(v=>v.coordinates).length,unmappedVenues:items.filter(v=>!v.coordinates).length,geographicState:items.some(v=>v.coordinates)?'partial-verified-locations':'blocked-unverified-venue-metadata',items},'scoring-dna':map('origin',SHOT_ZONES),'goal-target':map('target',NET_ZONES),'special-teams':{modelVersion:hockeyVersion,available,role:scope.role,coverage,total:eventCount,counts:Object.fromEntries(situations.map(s=>[s,buckets[s].events])),basis:'recorded-goal-events-scoring-team-perspective; entire active context'}};
}
