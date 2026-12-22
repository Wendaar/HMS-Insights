import test from 'node:test';
import assert from 'node:assert/strict';
import {validatePilotManifest} from '../scripts/player-evidence-pilot.mjs';
import {id} from '../scripts/player-test-support.mjs';

const game=(n,org='PHM',organisationId=id(1))=>({org,organisationId,report:{gameId:id(n),status:'FINISHED'},metadata:{status:'FINISHED'},tags:['synthetic'],ownership:'synthetic owned fixture'});
test('isolated pilot refuses population expansion, duplicate games and tenant aliasing',()=>{
 const manifest={version:1,games:[game(100)]};assert.equal(validatePilotManifest(manifest),manifest);
 for(const games of [[],Array.from({length:11},(_,i)=>game(100+i)),[game(100),game(100)],[game(100),game(101,'EUCHL')],[game(100),game(101,'UNKNOWN',id(2))]])assert.throws(()=>validatePilotManifest({version:1,games}),TypeError);
 assert.throws(()=>validatePilotManifest({version:1,games:[{...game(100),metadata:{status:'LIVE'}}]}),TypeError);
 assert.throws(()=>validatePilotManifest({version:1,games:[{...game(100),ownership:null}]}),TypeError);
});
