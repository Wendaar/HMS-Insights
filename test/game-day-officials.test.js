import test from 'node:test';
import assert from 'node:assert/strict';
import {officialPeople,gameOfficials,visibleOfficials,officialsLayout} from '../public/studio/game-day-officials.js';
import {mediaGame} from '../src/app/media-engine.js';
import {matchPreview} from '../src/app/game-day.js';
import {gameEventsResponse,lineupResponse,ids} from '../src/fixtures/real-game-sanitized.js';
test('only two current roles; names from strings/arrays/objects; no contacts, IDs, empty or sentinel names',()=>{
 const roles=gameOfficials({referee:[{firstName:'Jan',lastName:'Novák',email:'secret'},{name:'Martin Dvořák',phone:'secret'},'Jan Novák'],timekeeper:'Petr Svoboda; Alena Černá'});
 assert.deepEqual(roles.map(r=>r.id),['referee','timekeeper']);assert.deepEqual(roles[0].people,['Jan Novák','Martin Dvořák']);assert.deepEqual(roles[1].people,['Petr Svoboda','Alena Černá']);assert.doesNotMatch(JSON.stringify(roles),/secret|email|phone/);
 assert.deepEqual(officialPeople([undefined,null,'null','undefined',{},'',{id:'secret'}]),[]);
});
test('empty roles, visibility, graphic-only overrides and source restoration',()=>{
 const roles=gameOfficials({referee:'Jan Novák'});
 assert.equal(visibleOfficials(roles).length,1);assert.equal(visibleOfficials(roles,{hideEmpty:false}).length,2);
 assert.deepEqual(visibleOfficials(roles,{enabled:false}),[]);assert.deepEqual(visibleOfficials(roles,{visible:{referee:false}}),[]);
 assert.deepEqual(visibleOfficials(gameOfficials(),{hideEmpty:false}),[]);
 assert.deepEqual(visibleOfficials(roles,{overrides:{referee:'A\nB',timekeeper:'C'}}).map(r=>r.people),[['A','B'],['C']]);
 assert.deepEqual(visibleOfficials(roles)[0].people,['Jan Novák']);
});
test('every name and diacritic survives measured wrapping within cells',()=>{
 const long='Ing. Štěpán Alexandr Dvořák Novotný Žluťoučký';
 for(const width of [400,864,1600]){
  const layout=officialsLayout(gameOfficials({referee:[long,'Jan Novák'],timekeeper:'Alena Černá'}),width,(s,size)=>Array.from(s).length*size*.6);
  assert.ok(layout.height>0);for(const cell of layout.cells)for(const line of cell.lines)assert.ok(Array.from(line).length*layout.size*.6<=layout.cellWidth-layout.padding*2);
  assert.equal(layout.cells[0].lines.join('').replaceAll(' ',''),(long+'Jan Novák').replaceAll(' ',''));
 }
});
test('existing scoped read loads assignments once, projects only names, rejects foreign data and binds public metadata',async()=>{
 let calls=0;
 const base={env:{HMS_API_TOKEN:'test',HMS_PHM_ORGANIZATION_ID:ids.org},fetchMetadata:async()=>null,fetchOrganization:async()=>({}),fetchBrandingDetail:async()=>({}),loadVenues:async()=>({items:[]}),resolveVenueBackground:async()=>null};
 const read=async(n,detailFields,metadata)=>{
  const gameId=`abcdef${String(n).padStart(2,'0')}-2222-4222-8222-222222222222`,detail={...gameEventsResponse,gameId,...detailFields};
  return mediaGame('PHM',gameId,{...base,fetchResponses:async()=>{calls++;return [detail,detail,{...lineupResponse,gameId},metadata];}});
 };
 const detailFields={referee:[{name:'Jan Novák',email:'secret'},{firstName:'Martin',lastName:'Dvořák'}],timekeeper:'Petr Svoboda'};
 const game=await read(11,detailFields,null);assert.deepEqual(game.officials[0].people,['Jan Novák','Martin Dvořák']);assert.equal(calls,1);
 const preview=await matchPreview('PHM',game.gameId,{...base,mediaGame:async()=>game});assert.deepEqual(preview.officials,game.officials);assert.equal(calls,1);
 const publicData={HomeTeam:{teamId:ids.home},AwayTeam:{teamId:ids.away},startDate:game.playedOn,...detailFields};
 const bound=await read(12,{},publicData);assert.equal(bound.officials[0].people.length,2);
 for(const [n,metadata]of [[13,{...publicData,startDate:'2000-01-01'}],[14,{...publicData,HomeTeam:{teamId:ids.away}}]])assert.deepEqual((await read(n,{},metadata)).officials.flatMap(r=>r.people),[]);
 await assert.rejects(read(15,{organizationId:ids.home,...detailFields},publicData));
 const cleared=await read(16,{referee:null,timekeeper:null},publicData);assert.deepEqual(cleared.officials.flatMap(r=>r.people),[]);
});
