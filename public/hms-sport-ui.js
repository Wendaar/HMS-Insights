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
export function sportingBadge(metric,{level=null,compact=false,label}={}){
 if(!Object.hasOwn(glyphs,metric))throw new TypeError('Unknown sporting badge');
 if(level!==null&&(!Number.isFinite(level)||level<0))throw new TypeError('Invalid badge level');
 const glyph=glyphs[metric],description=label??glyph+(level===null?'':' '+level);
 return `<span class="hms-sport-badge${compact?' hms-sport-badge-small':''}" data-badge="${metric}" role="img" aria-label="${escape(description)}"><svg viewBox="0 0 64 68" aria-hidden="true"><path class="hms-badge-ribbon" d="m17 39-5 24 13-7 7 9 6-24m8-2 6 24-13-7-7 9-6-24"/><path class="hms-badge-cup" d="M16 12h32v21c0 11-7 18-16 18S16 44 16 33ZM16 17H7v10c0 9 5 14 12 14m29-24h9v10c0 9-5 14-12 14"/><text x="32" y="33" text-anchor="middle" class="hms-badge-glyph${glyph.length>4?' hms-badge-streak':''}">${glyph}</text></svg>${level===null?'':`<span class="hms-badge-level">${escape(level)}</span>`}</span>`;
}
