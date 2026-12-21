// Shared transport policy, not an asset version or publication decision.
export function retryAfterSeconds(value, now=Date.now(), fallback=15) {
  if(typeof value!=='string'||!value.trim())return fallback;
  const raw=value.trim();
  const seconds=/^\d+$/.test(raw)?Number(raw):/^[A-Za-z]{3}, /.test(raw)?(Date.parse(raw)-now)/1000:NaN;
  return Number.isFinite(seconds)?Math.min(300,Math.max(1,Math.ceil(seconds))):fallback;
}
