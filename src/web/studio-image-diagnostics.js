// No URLs, tenant names, request headers, credentials or exception messages.
// Logging is lazy (no interval): <=8 failure samples + 1 summary per minute.
export function createImageDiagnostics({now=Date.now,logger=console,onEvent}={}) {
  let started=now(),samples=0,counts={},bytes=0;
  const seen=new Set();
  function record(event) {
    const time=now();
    if(time-started>=60000){
      try{logger?.info?.('image-proxy-window',{windowMs:time-started,counts,bytes});}catch{}
      started=time;samples=0;counts={};bytes=0;seen.clear();
    }
    counts[event.outcome]=(counts[event.outcome]??0)+1;
    bytes+=event.bytes??0;
    try{onEvent?.({...event});}catch{/* Observability cannot break an export. */}
    if(event.reason&&event.reason!=='invalid_source'&&samples<8){
      const key=event.assetId+':'+event.reason;
      if(!seen.has(key)){
        seen.add(key);samples++;
        try{logger?.warn?.('image-proxy-failure',{assetId:event.assetId,reason:event.reason,status:event.status,upstreamStatus:event.upstreamStatus,retryAfter:event.retryAfter});}catch{}
      }
    }
  }
  return {record,snapshot:()=>({counts:{...counts},bytes,samples,windowStartedAt:started})};
}
