import test from 'node:test';
import assert from 'node:assert/strict';
import {renderAchievementBadge,resolveAchievementArtwork,achievementArtwork,badgeTier} from '../public/players/achievement-artwork.js';

test('achievement artwork accepts reviewed replaceable assets and tenant overrides without changing rules',()=>{
 for(const format of ['svg','png','webp']){
  const registry={...achievementArtwork,organizations:{phm:{badge:{clubs:{src:`/players/artwork/designer.${format}`}},hall:{src:`/players/artwork/hall.${format}`}}}};
  assert.equal(resolveAchievementArtwork({organization:'PHM',family:'clubs',registry}).src,`/players/artwork/designer.${format}`);
  assert.equal(resolveAchievementArtwork({organization:'euchl',family:'clubs',registry}).src,achievementArtwork.badge.default.src);
  assert.equal(resolveAchievementArtwork({organization:'phm',kind:'hall',registry}).src,`/players/artwork/hall.${format}`);
 }
 for(const src of ['https://unreviewed.example/x.svg','/players/../private.svg','/players/artwork/x.html'])assert.throws(()=>resolveAchievementArtwork({registry:{...achievementArtwork,badge:{default:{src}}}}));
});

test('badge presentation exposes distinct accessible states, sizes and escaped labels',()=>{
 for(const state of ['unlocked','locked','in-progress','unavailable'])for(const size of ['compact','standard','large']){
  const html=renderAchievementBadge({family:'clubs',metric:'GP',attained:10000,state,size,label:'GP <10000>'});
  assert.ok(html.includes(`data-state="${state}"`));assert.ok(html.includes(`data-size="${size}"`));assert.ok(html.includes('aria-label="GP &lt;10000&gt; · '));assert.ok(html.includes(state==='unavailable'?'data-digits="1"':'data-digits="5"'));assert.ok(html.includes('alt="" aria-hidden="true"'));
 }
 assert.throws(()=>renderAchievementBadge({attained:Infinity}));assert.throws(()=>renderAchievementBadge({state:'earned'}));
 assert.equal(badgeTier(100),'gold');assert.equal(badgeTier(1000),'diamond');
});
