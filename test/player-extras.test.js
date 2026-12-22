import test from 'node:test';
import assert from 'node:assert/strict';
import {extrasSelection} from '../public/players/extras.js';
import {playerDirectoryProfileURL} from '../public/players/player-url.js';

const id='11111111-2222-4333-8444-555555555555';
test('Extras stores only a valid UUID per organisation and tolerates blocked storage',()=>{
  const map=new Map();
  const storage=()=>({getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)});
  const phm=extrasSelection('PHM',storage),other=extrasSelection('other',storage);
  phm.save(id);
  assert.equal(extrasSelection('phm',storage).read(),id);
  assert.equal(other.read(),null);
  other.save(id);
  phm.save(null);
  assert.equal(other.read(),id);
  assert.equal(phm.read(),null);
  map.set([...map.keys()][0],'../bad');
  assert.equal(other.read(),null);
  const blocked=extrasSelection('phm',()=>{throw Error()});
  blocked.save(id);
  assert.equal(blocked.read(),null);
});
test('Extras adds only the opt-in flag to the standard goalie link',()=>{
  const opts={lang:'en',role:'goalie',modules:['overview','games']};
  const link=new URL(playerDirectoryProfileURL('phm',id,{...opts,extras:true}),'https://example.org');
  assert.equal(link.searchParams.get('entry'),'extras');
  link.searchParams.delete('entry');
  assert.equal(link.pathname+link.search,playerDirectoryProfileURL('phm',id,opts));
});

test('Extras requires a full name before searching',async()=>{
  const {extrasName}=await import('../public/players/extras.js');
  for(const input of ['','   ','Jan',' Jan  ','Jan -','12 34'])assert.equal(extrasName(input),'');
  assert.equal(extrasName('  Jiří   Novák  '),'Jiří Novák');
  assert.equal(extrasName('Jean-Luc de Vries'),'Jean-Luc de Vries');
});
