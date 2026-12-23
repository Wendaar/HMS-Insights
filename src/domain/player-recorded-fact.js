export const recordedSourceVersion='hms-recorded-player-v2';
const count=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
// One reporting policy, shared by source adapters, preparation, logs and Hall.
export function recordedPlayerFact(fact,role){
 const {recordedContext:c,...f}=fact??{};
 if(c&&['WIN','DRAW','LOSS'].includes(c.teamResult))f.result=c.teamResult;
 if(!c||f.recordedSourceRevision===recordedSourceVersion||f.recordedSourceRevision==='hms-recorded-player-v1')return f;
 if(c.penaltiesKnown)f.pim=c.penaltyEvents===c.timedPenalties?count(c.pim):null;
 if(role!=='goalie')return f;
 const active=c.ownSaves>0||c.ownGA>0;
 const individualSV=active&&c.savesKnown&&c.saveEvents>0&&c.saveEvents===c.namedSaves&&(count(c.teamSaves)===null||c.teamSaves===c.saveEvents);
 const individualGA=active&&c.goalsKnown&&c.goalEvents===c.namedGA&&c.goalEvents===c.teamGA;
 const teamSV=count(c.teamSaves)??(c.savesKnown&&(c.saveEvents>0||!(count(f.saves)>0))?count(c.saveEvents):null);
 f.saves=individualSV?c.ownSaves:teamSV??count(f.saves);
 f.ga=individualGA?c.ownGA:count(c.teamGA)??count(f.ga);
 f.goalieStatisticsBasis={saves:individualSV?'individual-events':teamSV!==null?'team-lineup-fallback':'recorded-player-count',ga:individualGA?'individual-events':count(c.teamGA)!==null?'team-lineup-fallback':'recorded-player-count'};
 return f;
}
