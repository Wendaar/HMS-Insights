// Presentation-only registry. Reviewed local SVG/PNG/WebP assets; no grants,
// thresholds, source requests or administrative runtime upload URLs here.
export const achievementArtwork={
 badge:{default:{src:'/players/artwork/achievement-placeholder.svg',format:'svg',temporary:true}},
 hall:{default:{src:'/players/hall.svg',format:'svg',temporary:true}},
 organizations:{}, // Future reviewed overrides: org -> {badge:{family/key},hall}.
};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const badgeTier=n=>n>=1000?'diamond':n>=200?'platinum':n>=100?'gold':n>=50?'silver':n>=25?'bronze':'teal';
export function resolveAchievementArtwork({kind='badge',family='default',metric='',tier='',organization='',registry=achievementArtwork}={}){
 if(!['badge','hall'].includes(kind))throw new TypeError('Artwork kind');
 const owned=registry.organizations?.[String(organization).toLowerCase()],table=kind==='badge'?owned?.badge:owned?.hall;
 const asset=kind==='badge'?(table?.[family+'.'+metric+'.'+tier]??table?.[family]??registry.badge[family+'.'+metric+'.'+tier]??registry.badge[family]??registry.badge.default):(table??registry.hall.default);
 if(!asset||!/^\/players\/[a-zA-Z0-9_./-]+\.(svg|png|webp)$/.test(asset.src)||asset.src.includes('..'))throw new TypeError('Reviewed local artwork required');
 return asset;
}
export function renderAchievementBadge({family='clubs',metric='★',attained=null,tier=badgeTier(attained??0),state='unlocked',size='standard',label,organization,registry}={}){
 if(!['unlocked','locked','in-progress','unavailable'].includes(state)||!['compact','standard','large'].includes(size)||!['teal','bronze','silver','gold','platinum','diamond'].includes(tier)||attained!==null&&(!Number.isFinite(attained)||attained<0))throw new TypeError('Badge presentation');
 const asset=resolveAchievementArtwork({family,metric,tier,organization,registry}),number=attained===null?'':new Intl.NumberFormat('en-US',{useGrouping:false,maximumFractionDigits:2}).format(attained),description=label??[family,metric,number,state].filter(Boolean).join(' · ');
 return `<span class="ag-badge ab-badge" data-badge-family="${esc(family)}" data-metric="${esc(metric)}" data-tier="${tier}" data-state="${state}" data-size="${size}" role="img" aria-label="${esc(description)}"><img class="ab-art" src="${esc(asset.src)}" alt="" aria-hidden="true"><span class="ab-content" aria-hidden="true"><span class="ab-metric">${esc(metric)}</span>${number?`<span class="ab-value" data-digits="${number.length}">${number}</span>`:''}</span></span>`;
}
