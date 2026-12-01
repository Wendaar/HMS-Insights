import {assertAcceptanceDatabase} from './preview-environment.js';
await assertAcceptanceDatabase();
await import('../build-media-client.js');
console.log('Player acceptance: dedicated Preview database/schema verified; no live provider credentials.');
