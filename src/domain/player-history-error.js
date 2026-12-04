// Bounded operator diagnostics; never return source/SQL messages or credentials.
export class PlayerHistoryError extends Error {
 constructor(code,{gameId,sourceStatus}={}){super('Historical preparation stopped.');this.code=code;if(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(gameId??''))this.gameId=gameId;if(Number.isInteger(sourceStatus)&&sourceStatus>=400&&sourceStatus<=599)this.sourceStatus=sourceStatus;}
}
export function playerHistoryError(error,gameId){
 if(error instanceof PlayerHistoryError)return error;
 const message=String(error?.message??error??'');
 const sourceStatus=error?.name==='HmsRequestError'?error.status:Number(/HMS API vrátilo (\d{3})/.exec(message)?.[1])||undefined;
 let code=sourceStatus?'HMS_SOURCE_HTTP_ERROR':'HISTORY_PREPARATION_FAILED';
 if(/Foreign canonical game/.test(message))code='CANONICAL_SCOPE_MISMATCH';
 else if(/Foreign historical analysis|Zdroj neodpovídá organizaci/.test(message))code='SOURCE_SCOPE_MISMATCH';
 else if(/stránkování|paging/i.test(message))code='SOURCE_PAGING_MISMATCH';
 else if(/Concurrent preparation checkpoint/.test(message))code='CHECKPOINT_CONFLICT';
 else if(/SQL bound/.test(message))code='SQL_BATCH_LIMIT';
 else if(/byte bound/.test(message))code='SOURCE_SIZE_LIMIT';
 else if(/Population batch budget/.test(message))code='PREPARATION_BATCH_LIMIT';
 else if(/Shared resource pressure/.test(message))code='RESOURCE_PRESSURE';
 else if(/Chybí povinná hodnota/.test(message))code='SOURCE_REQUIRED_FIELD_MISSING';
 else if(/Neplatný čas události/.test(message))code='SOURCE_EVENT_TIME_INVALID';
 else if(/Neplatná délka trestu/.test(message))code='SOURCE_PENALTY_INVALID';
 else if(/patří k různým zápasům|jiný zápas/.test(message))code='SOURCE_GAME_MISMATCH';
 else if(/pouze dokončený zápas/.test(message))code='SOURCE_GAME_NOT_FINISHED';
 else if(/Neplatná číselná hodnota|out of range/.test(message))code='SOURCE_NUMBER_INVALID';
 else if(/violates.*constraint/i.test(message))code='CANONICAL_CONSTRAINT';
 return new PlayerHistoryError(code,{gameId,sourceStatus});
}
