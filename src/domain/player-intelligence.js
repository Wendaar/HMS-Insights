import {verifiedGameStars} from './player-source-evidence.js';
import {verifiedGoalieFact} from './player-goalie-evidence.js';
import {isGameId} from './game-summary.js';
import {sportingImage} from '../../public/game-report-media.js';
export const playerModelVersion='player-intelligence-v1.1';
export const dimensions=['competitionId','seasonId','groupId','phaseId','teamId'];
const text=v=>typeof v==='string'?v.slice(0,200):'';
export const validCount=v=>v!==null&&v!==undefined&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;
export function playerScope(input={}){
 const scope={range:input.range??(input.seasonId?'season':'career'),role:input.role??'skater'};
 if(!['career','season'].includes(scope.range)||!['skater','goalie'].includes(scope.role))throw new TypeError('Invalid player scope');
 for(const key of dimensions){if(input[key]!=null&&input[key]!==''&&input[key]!=='null'){if(!isGameId(input[key]))throw new TypeError('Invalid scope ID');scope[key]=input[key].toLowerCase();}}
 if(scope.range==='season'&&!scope.seasonId||scope.range==='career'&&scope.seasonId||!scope.seasonId&&(scope.groupId||scope.phaseId))throw new TypeError('Incompatible scope');
 return scope;
}
export const matchesScope=(bucket,scope)=>dimensions.every(k=>!scope[k]||bucket[k]===scope[k])&&bucket.role===scope.role;
export function scopeKey(scope){return JSON.stringify(playerScope(scope));}
// Background-only cube builder. Serving a profile never receives game history.
export function aggregatePlayerFacts(rows){
 if(rows.length>20000)throw new RangeError('Player history exceeds bounded aggregation');
 const buckets=new Map(),seen=new Set();let identity=null;
 for(const row of rows){
  const key=row.game_id+'|'+row.role;if(seen.has(key))throw new Error('Duplicate canonical contribution');seen.add(key);
  const f=row.role==='goalie'?verifiedGoalieFact(row.fact):row.fact,scope=Object.fromEntries(dimensions.map(k=>[k,row[k.replace(/[A-Z]/g,c=>'_'+c.toLowerCase())]]));
  const bucketKey=JSON.stringify({...scope,role:row.role});
  let b=buckets.get(bucketKey);
  if(!b){b={...scope,role:row.role,competition:text(f.competition),season:text(f.season),group:text(f.group),phase:text(f.phase),team:text(f.team),teamLogoUrl:sportingImage(f.teamLogoUrl),color:/^#[\da-f]{6}$/i.test(f.color??'')?f.color:null,games:0,counts:{},known:{},firstDate:null,lastDate:null};buckets.set(bucketKey,b);}
  b.games++;if((row.role==='skater'?['goals','assists']:['saves','ga']).every(k=>validCount(f[k])!==null))b.usable=(b.usable??0)+1;const date=String(row.played_on instanceof Date?row.played_on.toISOString():row.played_on).slice(0,10);
  b.firstDate=!b.firstDate||date<b.firstDate?date:b.firstDate;b.lastDate=!b.lastDate||date>b.lastDate?date:b.lastDate;
  for(const metric of row.role==='skater'?['goals','assists','pim']:['saves','ga','pim']){const value=row.role==='goalie'&&metric==='pim'&&(!['verified-source','synthetic-acceptance'].includes(f.evidence?.source)||f.evidence.pimVerified!==true)?null:validCount(f[metric]);if(value!==null){b.counts[metric]=(b.counts[metric]??0)+value;b.known[metric]=(b.known[metric]??0)+1;}}
  const evidence=f.evidence;
  if(row.role==='goalie'&&['verified-source','synthetic-acceptance'].includes(evidence?.source)&&(evidence.appearanceKnown===true||evidence.appearanceVerified===true)){
   const values={verifiedAppearances:Number(evidence.appearanceVerified===true)};
   if(evidence.appearanceVerified===true){
   if(evidence.winVerified===true&&['WIN','DRAW','LOSS'].includes(f.result))Object.assign(values,{wins:Number(f.result==='WIN'),draws:Number(f.result==='DRAW'),losses:Number(f.result==='LOSS')});
   if(evidence.shutoutVerified===true&&validCount(f.ga)!==null)values.shutouts=Number(f.ga===0);
   if(evidence.shotsVerified===true&&validCount(f.saves)!==null&&validCount(f.ga)!==null)Object.assign(values,{shotsFaced:Number(f.saves)+Number(f.ga),verifiedSaves:Number(f.saves)});
   }
   for(const [k,v]of Object.entries(values)){b.counts[k]=(b.counts[k]??0)+v;b.known[k]=(b.known[k]??0)+1;}
  }
  const stars=verifiedGameStars(evidence);if(stars!==null){b.counts.stars=(b.counts.stars??0)+stars;b.known.stars=(b.known.stars??0)+1;}
  // Latest observed identity, never an assertion of current registration.
  if(!identity||date>=identity.observedOn)identity={name:text(f.name)||identity?.name||'',portraitUrl:sportingImage(f.portraitUrl)??identity?.portraitUrl??null,number:validCount(f.number),position:['F','D'].includes(f.position)?f.position:row.role==='goalie'?'G':null,observedOn:date,team:text(f.team),teamId:row.team_id,teamLogoUrl:sportingImage(f.teamLogoUrl),color:b.color,teamBasis:'last-recorded'};
  if(!b.identity||date>=b.identity.observedOn)b.identity={name:text(f.name)||identity?.name||'',portraitUrl:sportingImage(f.portraitUrl)??b.identity?.portraitUrl??identity?.portraitUrl??null,number:validCount(f.number),position:['F','D'].includes(f.position)?f.position:row.role==='goalie'?'G':null,observedOn:date,team:text(f.team),teamId:row.team_id,teamLogoUrl:sportingImage(f.teamLogoUrl),color:b.color,teamBasis:'last-recorded'};
 }
 if(buckets.size>1000)throw new RangeError('Player context limit');
 return {modelVersion:playerModelVersion,identity,buckets:[...buckets.values()]};
}
const metric=(value,known,total,basis='recorded-events')=>({value:known?value:null,state:!known?'unavailable':known===total?'known':'partial',basis,observed:known});
export function playerOverview(buckets,role){
 const total=buckets.reduce((s,b)=>s+b.games,0),result={appearances:metric(total,total,total,'recorded-lineups')};
 for(const k of role==='skater'?['goals','assists','pim']:['saves','ga'])result[k]=metric(buckets.reduce((s,b)=>s+(b.counts[k]??0),0),buckets.reduce((s,b)=>s+(b.known[k]??0),0),total);
 for(const k of role==='skater'?['stars']:['pim','stars'])result[k]=metric(buckets.reduce((s,b)=>s+(b.counts[k]??0),0),buckets.reduce((s,b)=>s+(b.known[k]??0),0),total,k==='stars'?'verified-game-stars':'recorded-events');
 if(role==='skater')result.points=result.goals.value!==null&&result.assists.value!==null?{...result.goals,value:result.goals.value+result.assists.value,state:result.goals.state==='known'&&result.assists.state==='known'?'known':'partial'}:metric(null,0,total);
 else {
  for(const k of ['verifiedAppearances','shotsFaced','wins','draws','losses','shutouts'])result[k]=metric(buckets.reduce((s,b)=>s+(b.counts[k]??0),0),buckets.reduce((s,b)=>s+(b.known[k]??0),0),total,'verified-goalie-events');
  const saves=buckets.reduce((s,b)=>s+(b.counts.verifiedSaves??0),0);result.savePercentage={...result.shotsFaced,value:result.shotsFaced.value>0?100*saves/result.shotsFaced.value:null,basis:'actual-attributed-shots'};if(result.savePercentage.value===null)result.savePercentage.state='unavailable';
  for(const k of ['gaa','timeOnIce'])result[k]=metric(null,0,total,'unverified');
 }
 return result;
}
export function profileProjection(cube,scope,{playerId,organisationId,generation,policyRevision,portraitAllowed=false,aggregatedAt,dirty=false,breakdownOffset=0,contextConstraints={}}){
 const buckets=cube.buckets.filter(b=>matchesScope(b,scope)),overview=playerOverview(buckets,scope.role);
 const identity=buckets.map(b=>b.identity).filter(Boolean).sort((a,b)=>a.observedOn.localeCompare(b.observedOn)).at(-1)??cube.identity;
 // Validate hierarchy against observed owned contexts, including empty selections.
 for(const k of dimensions)if(scope[k]&&!cube.buckets.some(b=>dimensions.every(parent=>parent===k||!scope[parent]||b[parent]===scope[parent])&&b[k]===scope[k]))throw new TypeError('Unknown player context');
 const contexts=cube.buckets.filter(b=>dimensions.every(k=>!contextConstraints[k]||b[k]===contextConstraints[k])).map(b=>Object.fromEntries([...dimensions,'role','competition','season','group','phase','team'].map(k=>[k,b[k]])));
 const breakdown=buckets.slice(breakdownOffset,breakdownOffset+10).map(b=>({...Object.fromEntries([...dimensions,'competition','season','group','phase','team','teamLogoUrl'].map(k=>[k,b[k]])),overview:playerOverview([b],scope.role)}));
 const teamBuckets=cube.buckets.filter(b=>matchesScope(b,{...scope,teamId:undefined})&&dimensions.every(k=>!contextConstraints[k]||b[k]===contextConstraints[k]));
 const teams=[...new Map(teamBuckets.sort((a,b)=>a.lastDate.localeCompare(b.lastDate)).map(b=>[b.teamId,{teamId:b.teamId,name:b.team,logoUrl:b.teamLogoUrl,color:b.color}])).values()].sort((a,b)=>Number(b.teamId===identity?.teamId)-Number(a.teamId===identity?.teamId));
 return {teams:teams.slice(0,50),teamsTruncated:teams.length>50,schemaVersion:1,modelVersion:playerModelVersion,identity:{...identity,playerId,portraitUrl:portraitAllowed?(cube.metadata&&Object.hasOwn(cube.metadata,'portraitUrl')?cube.metadata.portraitUrl:identity?.portraitUrl):null},scope:{...scope,organisationId},generation:Number(generation),policyRevision:Number(policyRevision),overview,contexts:contexts.slice(0,25),contextsNextOffset:contexts.length>25?25:null,breakdown,breakdownNextOffset:buckets.length>breakdownOffset+10?breakdownOffset+10:null,coverage:{complete:false,expected:null,observed:overview.appearances.value??0,usable:buckets.reduce((n,b)=>n+(b.usable??0),0),excluded:(overview.appearances.value??0)-buckets.reduce((n,b)=>n+(b.usable??0),0),basis:'recorded-organization-history',unknown:true},freshness:{aggregatedAt,stale:dirty},modules:[{id:'overview',state:'known'},{id:'breakdown',state:'known'},{id:'rankings',state:scope.seasonId?'lazy':'unavailable'},{id:'games',state:'lazy'}]};
}
