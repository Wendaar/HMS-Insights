export const janVoice='7FpO7yFcBAfqM6vZJCg7';
export const arenaModels=[['eleven_v4_turbo','Eleven v4 Turbo'],['eleven_v4','Eleven v4'],['eleven_v3','Eleven v3']];
export function announcerConfig(value={}){
  if(!value||typeof value!=='object'||Array.isArray(value))throw new TypeError('Neplatné nastavení hlasatele.');
  const {enabled=false,defaultProvider='system',voiceId=janVoice,modelId='eleven_v4_turbo',dailyCharacterLimit=5000,costPer1000Credits=null}=value;
  if(typeof enabled!=='boolean'||!['system','elevenlabs'].includes(defaultProvider)||typeof voiceId!=='string'||!/^[a-zA-Z0-9]{16,40}$/.test(voiceId)||!arenaModels.some(([id])=>id===modelId)||!Number.isSafeInteger(dailyCharacterLimit)||dailyCharacterLimit<0||dailyCharacterLimit>100000||costPer1000Credits!==null&&(!Number.isFinite(costPer1000Credits)||costPer1000Credits<0||costPer1000Credits>10000))throw new TypeError('Zkontrolujte poskytovatele, hlas, model a limit hlasatele.');
  return {enabled,defaultProvider:enabled?defaultProvider:'system',voiceId,modelId,dailyCharacterLimit,costPer1000Credits};
}
