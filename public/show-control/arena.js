// Provider-independent plans: text/prosody, explicit pauses and mapped sound slots.
export const effectSlots=[['announcement-intro','Announcement Intro'],['attention-chime','Attention Chime'],['goal-accent','Goal Accent'],['assist-accent','Assist Accent'],['score-accent','Score Accent'],['home-celebration','Home Celebration'],['stars-fanfare','Stars Fanfare']];
export const quickAnnouncements=[
  ['offside','Ofsajd','Ofsajd.'],['icing','Zakázané uvolnění','Zakázané uvolnění.'],['hand','Přihrávka rukou','Přihrávka rukou.'],['high-stick','Hra vysokou holí','Hra vysokou holí.'],
  ['minute','Minuta do konce třetiny','Do konce třetiny zbývá jedna minuta.'],['two-minutes','Dvě minuty do konce utkání','Do konce utkání zbývají dvě minuty.'],
  ['timeout-home','Timeout · domácí','Oddechový čas domácího týmu.'],['timeout-away','Timeout · hosté','Oddechový čas hostujícího týmu.'],
  ['period-end','Konec třetiny','Konec třetiny.'],['game-end','Konec utkání','Konec utkání.'],['technical','Technická přestávka','Technická přestávka.']
];
const clean=v=>typeof v==='string'?v.trim().slice(0,240):'';
const number=v=>v!==null&&v!==undefined&&v!==''&&Number.isInteger(Number(v))&&Number(v)>=0&&Number(v)<=999?Number(v):null;
const words=['nula','jedna','dva','tři','čtyři','pět','šest','sedm','osm','devět','deset','jedenáct','dvanáct','třináct','čtrnáct','patnáct','šestnáct','sedmnáct','osmnáct','devatenáct'];
export function sayNumber(n){if(n<20)return words[n];if(n<100)return ['','','dvacet','třicet','čtyřicet','padesát','šedesát','sedmdesát','osmdesát','devadesát'][Math.floor(n/10)]+(n%10?' '+words[n%10]:'');return String(n);}
export function validClock(value){return typeof value==='string'&&/^\d{1,3}:[0-5]\d$/.test(value.trim())?value.trim():null;}
const clockText=value=>validClock(value)?'Čas '+value.trim().split(':').map(n=>sayNumber(Number(n))).join(' ')+'.':'';
export function normalizeGoal(input){
  if(!['home','away'].includes(input.side))throw new Error('Vyberte tým.');
  if(input.clock&&!validClock(input.clock))throw new Error('Čas zadejte jako mm:ss.');
  const person=p=>({name:clean(p?.name),number:number(p?.number)}),scorer=person(input.scorer);
  const score=input.score&&number(input.score.home)!==null&&number(input.score.away)!==null?{home:number(input.score.home),away:number(input.score.away)}:null;
  return {side:input.side,team:clean(input.team),clock:validClock(input.clock),scorer,assists:(input.assists??[]).slice(0,2).map(person).filter(p=>p.name||p.number!==null),score};
}
const playerText=p=>[p?.number!==null&&p?.number!==undefined?'číslo '+sayNumber(p.number):'',clean(p?.name)].filter(Boolean).join(', ');
export const templateParts=[['time','Čas'],['goal','Gól a tým'],['scorer','Střelec'],['assist','Asistence'],['score','Skóre'],['cheer','Podpora týmu']];
const base=()=>Object.fromEntries(templateParts.map(([key])=>[key,{rate:1,pitch:1,pauseMs:0}]));
export const defaultGoalTemplates={neutral:base(),hype:{...base(),time:{rate:.98,pitch:1.04,pauseMs:0},goal:{rate:1.08,pitch:1.16,pauseMs:0},scorer:{rate:.96,pitch:1.1,pauseMs:0},cheer:{rate:1.06,pitch:1.12,pauseMs:150}}};
export function goalTemplates(value){return Object.fromEntries(['neutral','hype'].map(mode=>[mode,Object.fromEntries(templateParts.map(([key])=>{const input=value?.[mode]?.[key],fallback=defaultGoalTemplates[mode][key];return [key,Object.fromEntries([['rate',.75,1.25],['pitch',.7,1.3],['pauseMs',0,1000]].map(([prop,min,max])=>[prop,Number.isFinite(input?.[prop])&&input[prop]>=min&&input[prop]<=max?input[prop]:fallback[prop]]))];}))]));}
export function goalPlan(input,hype='neutral',teams={},templates){
  const g=normalizeGoal(input),favored=hype===g.side,styles=goalTemplates(templates)[favored?'hype':'neutral'];
  const steps=[{slot:'announcement-intro'}],say=(key,text)=>{if(!text)return;const {rate,pitch,pauseMs}=styles[key];steps.push({text,rate,pitch,delivery:favored?'hype':'neutral'});if(pauseMs)steps.push({pauseMs});};
  say('time',clockText(g.clock));say('goal',`Gól${g.team?' týmu '+g.team:''}!`);
  if(playerText(g.scorer))say('scorer','Střelcem gólu je hráč '+playerText(g.scorer)+'.');
  steps.push({slot:'goal-accent'});
  for(const p of g.assists){say('assist','Asistence, '+playerText(p)+'.');steps.push({slot:'assist-accent'});}
  if(g.score){say('score','Stav utkání '+sayNumber(g.score.home)+' '+sayNumber(g.score.away)+'.');steps.push({slot:'score-accent'});}
  if(favored){say('cheer','Fanoušci'+(teams[g.side]?.shortName?' týmu '+clean(teams[g.side].shortName):'')+', podpořte svůj tým!');steps.push({slot:'home-celebration'});}
  return steps;
}
export function announcementPlan(event,hype='neutral',teams={},templates){
  if(event.type==='goal'&&event.goal)return goalPlan(event.goal,hype,teams,templates);
  return [{slot:event.type==='stars'?'stars-fanfare':'announcement-intro'},{text:event.text}];
}
export function manualPenalty({team,clock,number:nameNumber,name,reason,minutes}){
  if(clock&&!validClock(clock))throw new Error('Čas zadejte jako mm:ss.');
  return [clockText(clock),'Vyloučen hráč'+(team?' týmu '+clean(team):'')+'.',playerText({number:number(nameNumber),name}),clean(minutes)?clean(minutes)+' minut.':'',clean(reason)].filter(Boolean).join(' ');
}
