const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function sportLocale(org,explicit){
 const locale=explicit??(['phm','v2a'].includes(String(org).toLowerCase())?'cs-CZ':globalThis.navigator?.language??'cs-CZ');
 try{return Intl.getCanonicalLocales(locale)[0]??'cs-CZ';}catch{return 'cs-CZ';}
}
// Date-only sporting records are calendar dates, never shifted by the visitor TZ.
export function sportDate(value,locale='cs-CZ',{year=false}={}){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value??''))return '—';
 const date=new Date(value+'T12:00:00Z');if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)return '—';
 return new Intl.DateTimeFormat(locale,{day:'numeric',month:'numeric',...(year?{year:'numeric'}:{}),timeZone:'UTC'}).format(date).replace(/\s/g,'').replace(/\.$/,'');
}
const glyphs={appearances:'GP',wins:'W',goals:'G',assists:'A',points:'PT',stars:'★',saves:'SV',shutouts:'SO','point-streak':'PT…PT','goal-streak':'G…G','win-streak':'W…W',clean:'FP',savePercentage:'SV%'};
// Opt-in semantic metrics. Existing result/badge consumers retain their styles.
export const metricGlyph=metric=>glyphs[metric]??({pim:'TM',draws:'D',losses:'L',ga:'GA',gaa:'GA/60',goalsPerGame:'G/GP',assistsPerGame:'A/GP',ppg:'PT/GP'})[metric]??metric;
export function metricIcon(metric){
 const paths={appearances:'M8 3 3 6l3 5 2-1v11h8V10l2 1 3-5-5-3-4 3z',goals:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18m0 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8',assists:'m3 9 4-4 5 4 5-4 4 4m-18 6 4 4 5-4 5 4 4-4',points:'m14 2-9 12h6l-1 8 9-12h-6z',pim:'M8 2h8m-4 4v7l4 2m4-2a8 8 0 1 1-16 0 8 8 0 0 1 16 0',stars:'m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',wins:'m5 12 4 4L20 5',draws:'M4 9h16M4 15h16',losses:'m6 6 12 12M6 18 18 6',clean:'m12 2 9 4v6c0 5-5 9-9 10-4-1-9-5-9-10V6zm-5 10 3 3 7-7'};
 return `<svg class="hms-metric-icon" data-metric="${escape(metric)}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[({goalsPerGame:'goals',assistsPerGame:'assists',ppg:'points'})[metric]??metric]??paths.appearances}"/></svg>`;
}
export function sportingBadge(metric,{level=null,compact=false,label}={}){
 if(!Object.hasOwn(glyphs,metric))throw new TypeError('Unknown sporting badge');
 if(level!==null&&(!Number.isFinite(level)||level<0))throw new TypeError('Invalid badge level');
 const glyph=glyphs[metric],description=label??glyph+(level===null?'':' '+level);
 return `<span class="hms-sport-badge${compact?' hms-sport-badge-small':''}" data-badge="${metric}" role="img" aria-label="${escape(description)}"><svg viewBox="0 0 64 68" aria-hidden="true"><path class="hms-badge-ribbon" d="m17 39-5 24 13-7 7 9 6-24m8-2 6 24-13-7-7 9-6-24"/><path class="hms-badge-cup" d="M16 12h32v21c0 11-7 18-16 18S16 44 16 33ZM16 17H7v10c0 9 5 14 12 14m29-24h9v10c0 9-5 14-12 14"/><text x="32" y="33" text-anchor="middle" class="hms-badge-glyph${glyph.length>4?' hms-badge-streak':''}">${glyph}</text></svg>${level===null?'':`<span class="hms-badge-level">${escape(level)}</span>`}</span>`;
}
