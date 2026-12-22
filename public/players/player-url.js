// Absent selectors must never become literal "undefined" / "null" URL values.
// Keep other invalid values intact so the server still rejects invalid scopes.
export const cleanPlayerParams=input=>Object.fromEntries(Object.entries(input).filter(([,v])=>v!==undefined&&v!==null&&v!==''&&v!=='undefined'&&v!=='null'));
export const playerURLParams=input=>new URLSearchParams(cleanPlayerParams(input));
export const playerShareURL=(org,playerId,params)=>'/players/'+org+'/'+playerId+'?'+playerURLParams(params);

// Only selectors and display choices. Credentials/return URLs are never copied.
export const playerDirectoryProfileURL=(org,playerId,{lang='cs',scope={},role,modules,portalPage,widgetInstanceId,extras}={})=>playerShareURL(org,playerId,{lang,entry:extras?'extras':undefined,...Object.fromEntries(['competitionId','seasonId','groupId','phaseId','teamId'].filter(k=>scope[k]).map(k=>[k,scope[k]])),range:scope.seasonId?'season':'career',role,modules:modules?.join(','),portalPage,widgetInstanceId});
