// Static versioned definitions. No player values or eligibility logic in the browser.
export const achievementVersion='achievements-feedback-01.1';
export const achievementCategories=['clubs','awards','allstars','games','special','next'];
const def=(id,category,metric,cs,en,levels,roles=['skater','goalie'])=>({id,category,metric,cs,en,levels,roles});
export const achievementCatalog=[
 def('appearances','clubs','GP','Klub startů','Games Club',[5,10,25,50,60,75,100,150,200,250,300,500,750,1000]),
 def('wins','clubs','W','Klub výher','Winner Club',[10,25,50,75,100]),
 def('goals','clubs','G','Klub střelců','Sniper Club',[1,10,25,50,75,100,150,200],['skater']),
 def('assists','clubs','A','Klub nahrávačů','Playmaker Club',[1,10,25,50,75,100,150],['skater']),
 def('points','clubs','PT','Klub bodů','Points Club',[10,25,50,75,100,150,200,250],['skater']),
 def('stars','clubs','★','Klub hvězd','Star Club',[5,10,20,25,50]),
 def('saves','clubs','SV','Klub zákroků','Saves Club',[100,500,1000,1500,2000],['goalie']),
 def('shutouts','clubs','SO','Klub čistých kont','Shutout Club',[1,3,5,10,20],['goalie']),
 def('clean','special','CLEAN','Fair Play','Fair Play',[5,10,20,50]),
 def('point-streak','special','PT…PT','Bodová série','Point streak',[5,10,15,20],['skater']),
 def('win-streak','special','W…W','Vítězná série v zaznamenaných startech','Winning streak in recorded appearances',[3,5,10,20]),
 def('arenas','special','GP','Objevitel stadionů','Arena Explorer',[3,5,10,20]),
 def('ppg','special','G','Přesilovkový střelec','Power Play Hero',[5,10,20,50],['skater']),
 def('shg','special','G','Hrozba v oslabení','Short-handed Threat',[1,3,5,10],['skater']),
 def('HATTRICK','games','G','Hattrick','Hat trick',null,['skater']),
 def('MULTIPOINT_GAME','games','PT','Vícebodový zápas','Multi-point game',null,['skater']),
 def('EARLY_GOAL','games','G','Rychlý gól','Early goal',null,['skater']),
 def('BIG_SAVES','games','SV','Brankářský výkon','Goalie performance',null,['goalie']),
 def('GAME_STAR','games','★','Hvězda zápasu','Game Star',null),
 def('SHUTOUT','games','SO','Ověřené čisté konto','Verified shutout',null,['goalie']),
 def('FIRST_RECORDED_GOAL','games','G','První zaznamenaný gól','First recorded goal',null,['skater']),
 def('FIRST_RECORDED_APPEARANCE','games','GP','První zaznamenaný start','First recorded appearance',null),
 def('SEASON_GOAL_MILESTONE','games','G','Zaznamenaný gólový milník sezony za tým','Recorded team season goal milestone',null,['skater']),
 def('SEASON_POINT_MILESTONE','games','PT','Zaznamenaný bodový milník sezony za tým','Recorded team season point milestone',null,['skater']),
 def('PLAYER_GOAL_STREAK','games','G…G','Zaznamenaná gólová série za tým','Recorded team goal streak',null,['skater']),
];
export function achievementConfig(input){
 if(input===undefined)return undefined;
 if(!input||typeof input!=='object'||Array.isArray(input)||typeof input.enabled!=='boolean'||input.featured!==undefined&&typeof input.featured!=='boolean')throw new TypeError('Achievement configuration');
 const families=input.families??achievementCategories.filter(x=>x!=='next');
 if(!Array.isArray(families)||families.length>5||new Set(families).size!==families.length||families.some(x=>!achievementCategories.includes(x)||x==='next'))throw new TypeError('Achievement families');
 return {enabled:input.enabled,featured:input.featured!==false,families:[...families]};
}
