import {sportDate} from '../hms-sport-ui.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const isRateMetric=k=>['ppg','goalsPerGame','assistsPerGame','savePercentage','gaa'].includes(k);
export function periodLabel(label,locale){
 if(/^\d{4}-\d\d$/.test(label))return new Intl.DateTimeFormat(locale,{month:'short',year:'2-digit',timeZone:'UTC'}).format(new Date(label+'-01T12:00:00Z'));
 return /^\d{4}-\d\d-\d\d$/.test(label)?sportDate(label,locale):label;
}
// Rendering only: every displayed value comes from a prepared projection.
export function developmentChart(series,{period,metric,locale='cs-CZ',label='',equivalent='',missing='—'}={}){
 const fmt=n=>new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(n),bars=['monthly','seasons'].includes(period)&&!isRateMetric(metric),integer=bars||period==='cumulative',max=Math.max(1,...series.map(p=>p.value??0)),step=integer?Math.max(1,Math.ceil(max/4)):max/4,top=step*Math.ceil(max/step),ticks=Array.from({length:Math.round(top/step)+1},(_,i)=>i*step),W=560,H=240,L=46,R=20,T=28,B=48,plot=W-L-R,slot=plot/Math.max(1,series.length),x=i=>bars?L+slot*(i+.5):L+i*plot/Math.max(1,series.length-1),y=v=>H-B-(H-T-B)*v/top;
 let path='',previous=false;for(const [i,p]of series.entries()){if(p.value==null){previous=false;continue;}path+=(previous?'L':'M')+x(i)+' '+y(p.value)+' ';previous=true;}
 const points=series.map((p,i)=>{if(p.value==null)return '';const title=esc(periodLabel(p.label,locale)+': '+fmt(p.value)),a=`tabindex="0" aria-label="${title}"`,w=Math.min(64,slot*.62);return bars?`<g ${a}><title>${title}</title><rect x="${x(i)-w/2}" y="${y(p.value)}" width="${w}" height="${Math.max(1,H-B-y(p.value))}" rx="4"/><text class="pp-chart-value" x="${x(i)}" y="${y(p.value)-8}" text-anchor="middle">${fmt(p.value)}</text></g>`:`<circle ${a} cx="${x(i)}" cy="${y(p.value)}" r="4"><title>${title}</title></circle>`;}).join('');
 return `<svg class="pp-chart" data-chart-type="${bars?'bar':'line'}" data-metric="${esc(metric)}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${ticks.map(n=>`<line x1="${L}" x2="${W-R}" y1="${y(n)}" y2="${y(n)}"/><text x="${L-8}" y="${y(n)+4}" text-anchor="end">${fmt(n)}</text>`).join('')}${bars?'':`<path d="${path}"/>`}${points}${series.map((p,i)=>i===0||i===series.length-1||i%Math.max(1,Math.ceil(series.length/5))===0?`<text x="${x(i)}" y="${H-16}" text-anchor="middle">${esc(periodLabel(p.label,locale))}</text>`:'').join('')}</svg><details class="pp-equivalent"><summary>${esc(equivalent)}</summary><ul>${series.map(p=>`<li>${esc(periodLabel(p.label,locale))}: ${p.value==null?esc(missing):fmt(p.value)}</li>`).join('')}</ul></details>`;
}
