// Absent selectors must never become literal "undefined" / "null" URL values.
// Keep other invalid values intact so the server still rejects invalid scopes.
export const cleanPlayerParams=input=>Object.fromEntries(Object.entries(input).filter(([,v])=>v!==undefined&&v!==null&&v!==''&&v!=='undefined'&&v!=='null'));
export const playerURLParams=input=>new URLSearchParams(cleanPlayerParams(input));
export const playerShareURL=(org,playerId,params)=>'/players/'+org+'/'+playerId+'?'+playerURLParams(params);
