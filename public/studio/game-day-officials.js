// Display-only assignments. No contacts, IDs, staff database or HMS writes.
export const officialRoles=[
 {id:'referee',label:{cs:'Rozhodčí',en:'Referee'}},
 {id:'timekeeper',label:{cs:'Časoměřič',en:'Timekeeper'}},
];
export function officialPeople(value){
 const name=p=>typeof p==='string'?p:p&&typeof p==='object'?p.name??[p.firstName,p.lastName].filter(v=>typeof v==='string').join(' '):'';
 return [...new Set((Array.isArray(value)?value:[value]).flatMap(p=>{
  const text=name(p);return typeof text==='string'?text.split(/[\n;,]+/).map(s=>s.replace(/[\x00-\x1f]/g,' ').trim()).filter(s=>s&&!/^(undefined|null)$/i.test(s)):[];
 }))];
}
export function gameOfficials(source={}){
 return officialRoles.map(role=>({...role,people:officialPeople(source?.[role.id])}));
}
export function visibleOfficials(roles=[],state={}){
 if(state.enabled===false)return [];
 const result=roles.filter(r=>state.visible?.[r.id]!==false).map(r=>({...r,people:officialPeople(Object.hasOwn(state.overrides??{},r.id)?state.overrides[r.id]:r.people)}));
 if(!result.some(r=>r.people.length))return [];
 return state.hideEmpty===false?result:result.filter(r=>r.people.length);
}
// Measure before reserving space. Each name wraps without ellipsis; the caller
// reserves this exact height above the existing footer and below team cards.
export function officialsLayout(roles,width,measure,{size=25,gap=24,padding=18}={}){
 if(!roles.length)return {height:0,cells:[],size};
 const cellWidth=(width-gap*(roles.length-1))/roles.length,available=cellWidth-padding*2;
 const wrap=value=>{
  const lines=[];let line='';
  for(const word of value.split(/\s+/)){
   const next=line?line+' '+word:word;
   if(measure(next,size)<=available){line=next;continue;}
   if(line){lines.push(line);line='';}
   for(const char of Array.from(word)){
    if(line&&measure(line+char,size)>available){lines.push(line);line='';}
    line+=char;
   }
  }
  if(line.trim())lines.push(line.trim());return lines;
 };
 const cells=roles.map(role=>({...role,lines:role.people.flatMap(wrap)}));
 return {height:padding*2+size*1.1+Math.max(1,...cells.map(c=>c.lines.length))*size*1.25,cells,size,cellWidth,gap,padding};
}
