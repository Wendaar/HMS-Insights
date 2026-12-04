import {metricIcon,metricGlyph,metricLabel} from './metric-ui.js';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Select only this response's scope. Never choose the best of multiple team rows.
export function rankingPresentation(data,{role='skater',scope={}}={}){
 const allowed=role==='goalie'?['saves','savePercentage','wins','gaa']:['appearances','goals','assists','points','stars'];
 const rows=(data?.items??[]).filter(r=>allowed.includes(r.metric)&&Number.isFinite(r.value)&&r.value>=0&&Number.isInteger(r.rank)&&r.rank>0&&Number.isInteger(r.population)&&r.population>=r.rank&&(r.contextTeamId??null)===(scope.teamId??null));
 const seen=new Set(),details=rows.filter(r=>{const key=JSON.stringify([r.metric,r.teamId??null,r.basis,r.value,r.rank,r.population]);if(seen.has(key))return false;seen.add(key);return true;});
 const cards=allowed.flatMap(metric=>{const items=details.filter(r=>r.metric===metric);return items.length===1&&items[0].value>0?[items[0]]:[];});
 return {cards,details,missing:allowed.filter(metric=>!details.some(r=>r.metric===metric))};
}
export function renderPlayerRankings(data,{scope={},contexts=[],role='skater',lang='cs',locale='cs-CZ',timeZone}={}){
 const en=lang==='en',tr=(cs,enText)=>en?enText:cs,fmt=n=>new Intl.NumberFormat(en?'en-GB':'cs-CZ',{maximumFractionDigits:2}).format(n);
 const p=rankingPresentation(data,{scope,role});
 if(data?.state!=='known'||!p.details.length)return '<p class="pu-muted">'+tr('Pořadí pro tento rozsah zatím není připravené.','Rankings are not prepared for this scope yet.')+'</p>';
 const context=contexts.find(c=>c.seasonId===scope.seasonId&&(!scope.groupId||c.groupId===scope.groupId)&&(!scope.teamId||c.teamId===scope.teamId)),scopeName=[context?.competition,context?.season,scope.groupId?context?.group:null,scope.teamId?context?.team:null].filter(Boolean).join(' · ')||tr('Vybraný rozsah','Selected scope');
 const population=r=>r.basis==='official-person-totals'?tr('hráčů','players'):tr('záznamů hráč–tým','player–team records');
 const title=r=>metricIcon(r.metric)+' <span>'+esc(metricGlyph(r.metric,lang))+' · '+esc(role==='goalie'&&r.metric==='wins'?tr('Výhry brankáře (HMS)','Goalie wins (HMS)'):metricLabel(r.metric,lang))+'</span>';
 const rank=r=>'#'+r.rank+' / '+r.population;
 const sample=r=>tr('Způsobilost: starty > 0','Eligibility: GP > 0')+' · '+population(r);
 const team=r=>r.team??(r.teamId?tr('Název týmu nedostupný','Team name unavailable'):scopeName);
 const sorted=[...p.details].sort((a,b)=>a.metric.localeCompare(b.metric)||String(a.team??'').localeCompare(String(b.team??'')));
 return '<p class="pr-scope">'+esc(scopeName)+'</p><div class="pr-grid">'+p.cards.map(r=>'<article class="pr-card" data-metric="'+r.metric+'" data-top="'+(r.rank<=3?'3':r.rank<=10?'10':'none')+'"><div class="pr-metric">'+title(r)+'</div><strong class="pr-rank">'+rank(r)+'</strong><span class="pr-value">'+fmt(r.value)+' '+esc(metricGlyph(r.metric,lang))+'</span><small>'+esc(team(r))+'</small><small>'+esc(sample(r))+'</small></article>').join('')+'</div>'+(data.truncated?'<p class="pu-footnote">'+tr('Výběr pořadí je omezený; vyberte tým.','Ranking results are bounded; select a team.')+'</p>':'')+(p.missing.length?'<p class="pu-footnote">'+tr('Zatím nedostupné: ','Not yet available: ')+p.missing.map(m=>esc(metricLabel(m,lang))).join(', ')+'</p>':'')+'<details class="pr-details"><summary>'+tr('Další pořadí a týmy','Other rankings and teams')+'</summary><div class="pu-table-wrap"><table><thead><tr><th>'+tr('Metrika / tým','Metric / team')+'</th><th>'+tr('Hodnota','Value')+'</th><th>'+tr('Pořadí / populace','Rank / population')+'</th></tr></thead><tbody>'+sorted.map(r=>'<tr><th>'+(r.teamLogoUrl?'<img class="pu-small-logo" src="'+esc(r.teamLogoUrl)+'" alt="" loading="lazy"> ':'')+title(r)+'<small>'+esc(team(r))+' · '+esc(population(r))+'</small></th><td>'+fmt(r.value)+'</td><td class="pr-nowrap">'+rank(r)+'</td></tr>').join('')+'</tbody></table></div></details><p class="pu-footnote">'+esc(tr('Připravená tabulka HMS','Prepared HMS table'))+' · '+esc(new Date(data.asOf).toLocaleString(locale,{timeZone}))+'</p>';
}
