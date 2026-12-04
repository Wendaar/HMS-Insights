import {metricIcon,metricGlyph,metricLabel,metricId,metricDefinition} from './metric-ui.js';
// Presentation-only registry. Reviewed local SVG/PNG/WebP assets; no grants,
// thresholds, source requests or administrative runtime upload URLs here.
export const achievementArtwork={
 badge:{default:{src:'/players/artwork/frame-silver.svg',format:'svg',temporary:false}},
 frames:Object.fromEntries(['teal','bronze','silver','gold','platinum','diamond','legend'].map(tier=>[tier,{src:'/players/artwork/frame-'+tier+'.svg',format:'svg'}])),
 prestige:{default:{src:'/players/artwork/prestige-award.svg',format:'svg'},allstars:{src:'/players/artwork/prestige-all-stars.svg',format:'svg'}},
 hall:{default:{src:'/players/artwork/hall-background.webp',format:'webp',temporary:false}},
 organizations:{}, // Future reviewed overrides: org -> {badge:{family/key},hall}.
};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const badgeTier=n=>n>=1000?'diamond':n>=200?'platinum':n>=100?'gold':n>=50?'silver':n>=25?'bronze':'teal';
export function resolveAchievementArtwork({kind='badge',family='default',metric='',tier='',organization='',registry=achievementArtwork}={}){
 if(!['badge','hall','prestige'].includes(kind))throw new TypeError('Artwork kind');
 if(kind==='prestige'){const asset=registry.organizations?.[String(organization).toLowerCase()]?.prestige?.[family]??registry.prestige?.[family]??registry.prestige?.default??achievementArtwork.prestige.default;if(!/^\/players\/[a-zA-Z0-9_./-]+\.(svg|png|webp)$/.test(asset.src)||asset.src.includes('..'))throw new TypeError('Reviewed local artwork required');return asset;}
 const owned=registry.organizations?.[String(organization).toLowerCase()],table=kind==='badge'?owned?.badge:owned?.hall;
 const asset=kind==='badge'?(table?.[family+'.'+metric+'.'+tier]??table?.[family]??registry.badge[family+'.'+metric+'.'+tier]??registry.badge[family]??(registry===achievementArtwork?registry.frames?.[tier]:null)??registry.badge.default):(table??registry.hall.default);
 if(!asset||!/^\/players\/[a-zA-Z0-9_./-]+\.(svg|png|webp)$/.test(asset.src)||asset.src.includes('..'))throw new TypeError('Reviewed local artwork required');
 return asset;
}
export function renderAchievementBadge({family='clubs',metric='★',attained=null,tier=badgeTier(attained??0),state='unlocked',size='standard',label,organization,registry,lang='cs'}={}){
 if(attained!==null&&!['savePercentage','gaa'].includes(metric)&&!Number.isSafeInteger(attained))throw new TypeError('Count badge threshold must be an integer');
 if(!['unlocked','locked','in-progress','unavailable'].includes(state)||!['compact','standard','large'].includes(size)||!['teal','bronze','silver','gold','platinum','diamond','legend'].includes(tier)||attained!==null&&(!Number.isFinite(attained)||attained<0))throw new TypeError('Badge presentation');
 const en=lang==='en',prestige=family==='awards'||family==='allstars',id=prestige?(family==='allstars'?'all_stars':'awards'):metricId(metric),definition=metricDefinition(id),asset=resolveAchievementArtwork({kind:prestige?'prestige':'badge',family,metric,tier,organization,registry}),number=state==='unavailable'?'—':attained===null?'':new Intl.NumberFormat(en?'en-US':'cs-CZ',{useGrouping:false,maximumFractionDigits:2}).format(attained),states=en?{'unlocked':'Earned','locked':'Locked','in-progress':'In progress','unavailable':'Unavailable'}:{'unlocked':'Získáno','locked':'Uzamčeno','in-progress':'Rozpracováno','unavailable':'Nedostupné'},description=[label??metricLabel(id,lang),number,states[state]].filter(Boolean).join(' · '),symbol=state==='locked'?'🔒':state==='in-progress'?'↗':state==='unavailable'?'—':'✓';
 return '<span class="ag-badge ab-badge'+(prestige?' ab-prestige':'')+'" data-badge-family="'+esc(family)+'" data-metric="'+esc(metric)+'" data-semantic="'+esc(id)+'" data-tier="'+tier+'" data-state="'+state+'" data-size="'+size+'" role="img" aria-label="'+esc(description)+'" title="'+esc(description)+'" style="--ab-metric:'+ (definition?.color??'#8ebfe4')+'"><img class="ab-art" src="'+esc(asset.src)+'" alt="" aria-hidden="true"><span class="ab-content" aria-hidden="true">'+metricIcon(id)+'<span class="ab-metric">'+esc(metricGlyph(id,lang))+'</span>'+(number?'<span class="ab-value" data-digits="'+number.length+'">'+number+'</span>':'')+'</span><span class="ab-state" aria-hidden="true">'+symbol+'</span></span>';
}
