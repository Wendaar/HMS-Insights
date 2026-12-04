// Trusted vectors from the approved Feedback02 reference. Presentation only.
const paths={gp:'<path d="M8 3l4 2 4-2 5 5-4 4-2-2v11H9V10l-2 2-4-4z"/>',g:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/><path d="M12 1v4M23 12h-4"/>',a:'<path d="M3 19C3 9 10 5 20 5m-6-4 6 4-6 4"/><circle cx="4" cy="19" r="2"/>',pt:'<path d="M3 5h4l5 7m9-7h-4l-5 7m0 0v9m-4-4 4 4 4-4"/><path d="M2 3h6m-3-3v6"/>',w:'<path d="M12 3 21 6v7c0 4-5 7-9 9-4-2-9-5-9-9V6z"/><path d="m6 9 2 7 4-5 4 5 2-7"/>',d:'<path d="M5 9h14M5 15h14"/>',l:'<path d="m5 5 14 14m0-14L5 19"/>',pim:'<path d="M12 3 22 21H2zM12 9v5m0 3v1"/>',fp:'<path d="M12 3 21 6v7c0 4-5 7-9 9-4-2-9-5-9-9V6z"/><path d="m7 12 3 3 7-7"/>',ht:'<path d="M7 16 6 5q6-3 12 0l-1 11M6 12q6 2 12 0M2 17q10 6 20 0-1-2-5-2H7q-4 0-5 2z"/>',star:'<path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>',as:'<path d="m12 2 2 4 4 .5-3 3 .7 4-3.7-2-3.7 2 .7-4-3-3L10 6zM5 13l1.5 3 3.5.5-2.5 2.5.5 3L5 20.5 2 22l.5-3-2.5-2.5 3.5-.5zM19 13l1.5 3 3.5.5-2.5 2.5.5 3-3-1.5-3 1.5.5-3-2.5-2.5 3.5-.5z"/>',mvp:'<path d="M6 3h12v8c0 4-3 6-6 6s-6-2-6-6zM6 5H2v3c0 3 2 5 4 5m12-8h4v3c0 3-2 5-4 5M12 17v4M7 21h10"/>',sv:'<path d="M7 4q-5 3-4 9l2 7h12l4-9q1-4-3-4l-2 5V4q0-3-3-2v9-7q0-3-3-2v9-5q0-3-3-2z"/>',so:'<path d="M5 11Q5 2 12 2t7 9v6l-7 5-7-5zM7 10h10v4H7zM9 17h6"/>',map:'<path d="M20 9c0 6-8 13-8 13S4 15 4 9a8 8 0 1 1 16 0z"/><circle cx="12" cy="9" r="3"/>'};
export const metricRegistry=Object.freeze({
 games:{icon:'gp',en:['GP','Recorded appearances'],cs:['Z','Starty'],color:'#8EBFE4'},
 goals:{icon:'g',en:['G','Goals'],cs:['G','Góly'],color:'#62D59A'},
 assists:{icon:'a',en:['A','Assists'],cs:['A','Asistence'],color:'#A0D4B8'},
 points:{icon:'pt',en:['PT','Points'],cs:['B','Body'],color:'#28C982'},
 wins:{icon:'w',en:['W','Team wins'],cs:['V','Výhry týmu'],color:'#62D59A'},
 draws:{icon:'d',en:['D','Draws'],cs:['R','Remízy'],color:'#AAB8C3'},
 losses:{icon:'l',en:['L','Losses'],cs:['P','Prohry'],color:'#F18888'},
 penalty_minutes:{icon:'pim',en:['PIM','Penalty minutes'],cs:['TM','Trestné minuty'],color:'#F18888'},
 fair_play:{icon:'fp',en:['FP','Fair Play'],cs:['FP','Fair Play'],color:'#8ED8B2'},
 hat_trick:{icon:'ht',en:['HT','Hat trick'],cs:['HT','Hattrick'],color:'#E5BF72'},
 stars:{icon:'star',en:['★','Game Stars'],cs:['★','Hvězdy zápasu'],color:'#E5BF72'},
 all_stars:{icon:'as',en:['AS','All-Stars'],cs:['AS','All-Stars'],color:'#E5BF72'},
 awards:{icon:'mvp',en:['','League award'],cs:['','Ligové ocenění'],color:'#E5BF72'},
 mvp:{icon:'mvp',en:['MVP','Most valuable player'],cs:['MVP','Nejužitečnější hráč'],color:'#E5BF72'},
 saves:{icon:'sv',en:['SV','Recorded saves'],cs:['ZÁK','Zaznamenané zákroky'],color:'#8EBFE4'},
 shutouts:{icon:'so',en:['SO','Verified shutouts'],cs:['N','Ověřená čistá konta'],color:'#8EBFE4'}
});
const aliases={appearances:'games',GP:'games',G:'goals',A:'assists',PT:'points',W:'wins','★':'stars',SV:'saves',SO:'shutouts',CLEAN:'fair_play',clean:'fair_play',pim:'penalty_minutes',HATTRICK:'hat_trick',savePercentage:'saves',gaa:'shutouts','point-streak':'points','PT…PT':'points','goal-streak':'goals','win-streak':'wins','W…W':'wins',goalsPerGame:'goals',assistsPerGame:'assists',ppg:'points'};
export const metricId=id=>aliases[id]??id;
export const metricDefinition=id=>metricRegistry[metricId(id)];
const derived={savePercentage:{en:['SV%','Save percentage'],cs:['ZÁK%','Úspěšnost zákroků']},gaa:{en:['GAA','Official goals-against average'],cs:['GAA','Oficiální průměr inkasovaných gólů']},ga:{en:['GA','Attributed goals against'],cs:['IG','Připsané inkasované góly']},ppg:{en:['PT/GP','Points per game'],cs:['B/Z','Body na zápas']},goalsPerGame:{en:['G/GP','Goals per game'],cs:['G/Z','Góly na zápas']},assistsPerGame:{en:['A/GP','Assists per game'],cs:['A/Z','Asistence na zápas']}};
export const metricGlyph=(id,lang='en')=>(derived[id]??metricDefinition(id))?.[lang==='cs'?'cs':'en'][0]??id;
export const metricLabel=(id,lang='cs')=>(derived[id]??metricDefinition(id))?.[lang==='en'?'en':'cs'][1]??id;
export function metricIcon(id){const def=metricDefinition(id);return def?'<svg class="hms-metric-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[def.icon]+'</svg>':'';}
