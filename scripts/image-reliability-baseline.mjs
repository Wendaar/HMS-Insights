// Read-only Vercel observability snapshot. No deploy/purge, no raw request URLs/IPs.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdir,writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';
const [cli,since,until,output]=process.argv.slice(2);
if(!cli||!since||!until||!output)throw Error('Usage: node scripts/image-reliability-baseline.mjs <vercel-cli> <since-ISO> <until-ISO> <output.json>');
const metric=(metric,aggregation='sum',filter)=>({metric,aggregation,...(filter?{filter}:{})});
const filter='environment:production AND requestPath:"/api/studio-image"';
const queries={
  functions:{filter,metrics:{invocations:metric('vercel.function_invocation.count','count'),errors:metric('vercel.function_invocation.count','count','httpStatus >= 500'),p95Ms:metric('vercel.function_invocation.function_duration_ms','p95'),originTransferBytes:metric('vercel.function_invocation.fot_total_bytes')},groupBy:['requestHostname','httpStatus'],rowLimit:100},
  cdn:{filter,metrics:{requests:metric('vercel.request.count','count'),fastDataTransferBytes:metric('vercel.request.fdt_total_bytes')},groupBy:['requestHostname','httpStatus','cacheResult'],rowLimit:100},
};
const result={capturedAt:new Date().toISOString(),project:'prj_BlCu86WpDG3wOoF6BC3GGpMJccHw',since,until,environment:'production',path:'/api/studio-image',readOnly:true,results:{},limitations:['No tenant/app distinction in existing image URL contract.','No existing upstream image counters, browser cache/decode or photo freshness measurement.','Function origin transfer is not Fast Data Transfer.','Grouped results limited to 100 rows; check response for truncation/retention.']};
for(const [name,query]of Object.entries(queries)){
  try{
    const {stdout}=await promisify(execFile)(cli,['metrics','--project',result.project,'--since',since,'--until',until,'--data',JSON.stringify(query),'--json','--scope','wendaar'],{windowsHide:true,timeout:45000,maxBuffer:4e6});
    result.results[name]={query,response:JSON.parse(stdout)};
  }catch(error){result.results[name]={query,unavailable:true,exitCode:error.code??null};}
}
await mkdir(dirname(output),{recursive:true});await writeFile(output,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({output,results:Object.fromEntries(Object.entries(result.results).map(([k,v])=>[k,v.unavailable?'unavailable':v.response.summary??'captured']))}));
