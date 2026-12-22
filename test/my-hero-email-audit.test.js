import test from 'node:test';
import assert from 'node:assert/strict';
import {auditHmsPlayerEmail, registrationAuditUrl, summarizeRegistrationSample, runDiagnostic} from '../scripts/audit-hms-player-email.mjs';
import {PHM_ORGANIZATION_ID} from '../src/app/organizations.js';
const id = n => `${String(n).padStart(8, '0')}-1111-4111-8111-111111111111`;
const env = {HMS_API_TOKEN: 'synthetic-server-token', VERCEL_ENV: 'production', VERCEL_PROJECT_ID: 'prj_BlCu86WpDG3wOoF6BC3GGpMJccHw'};
const row = (n, email) => ({Player: {playerId: id(n), email}});
const json = data => new Response(JSON.stringify(data), {headers: {'content-type': 'application/json'}});
const identity = () => json({organizationId: PHM_ORGANIZATION_ID});

test('sample counts unique players, repeated registrations, missing/invalid and conflicting emails', () => {
  const result = summarizeRegistrationSample([
    row(1, 'fictional@example.invalid'), row(1, 'fictional@example.invalid'), row(2, 'fictional@example.invalid'),
    row(3, null), row(4, 'invalid'), row(5, 'one@example.invalid'), row(5, 'two@example.invalid'),
    {Player: {email: 'ignored@example.invalid'}},
  ], PHM_ORGANIZATION_ID);
  assert.equal(result.playersObserved, 5);
  assert.equal(result.repeatedPlayerRows, 2);
  assert.equal(result.playersWithEmail, 3);
  assert.equal(result.playersMissingEmail, 1);
  assert.equal(result.playersWithInvalidEmail, 1);
  assert.equal(result.rowsWithoutPlayerId, 1);
  assert.equal(result.playersWithConflictingEmails, 1);
  assert.equal(result.duplicateEmailGroups, 1);
  assert.equal(result.playersSharingEmail, 2);
  assert.equal(result.completePopulation, false);
  assert.doesNotMatch(JSON.stringify(result), /@|111111111111|ignored/);
});
test('duplicate groups count distinct players even with multiple conflicting shared emails', () => {
  const result = summarizeRegistrationSample([row(1, 'a@example.invalid'), row(1, 'b@example.invalid'), row(2, 'a@example.invalid'), row(2, 'b@example.invalid')], PHM_ORGANIZATION_ID);
  assert.equal(result.duplicateEmailGroups, 2); assert.equal(result.playersSharingEmail, 2);
});
test('no invented email canonicalization and no inferred complete population', () => {
  const result = summarizeRegistrationSample([row(1, 'A@example.invalid'), row(2, 'a@example.invalid'), row(3, 'a+test@example.invalid')], PHM_ORGANIZATION_ID);
  assert.equal(result.duplicateEmailGroups, 0);
  assert.equal(summarizeRegistrationSample([], PHM_ORGANIZATION_ID).completePopulation, false);
});
test('unknown/unconfigured org and mismatched server identity never read registrations', async () => {
  let calls = 0;
  for (const org of ['unknown', 'euchl', undefined]) {
    await auditHmsPlayerEmail({org, env, fetchImpl: async () => { calls++; return identity(); }});
  }
  assert.equal(calls, 0);
  const result = await auditHmsPlayerEmail({org: 'phm', env, fetchImpl: async () => { calls++; return json({organizationId: id(99)}); }});
  assert.equal(calls, 1); assert.equal(result.outcome, 'organization_mismatch');
});
test('explicit configured organization uses its own token and identity', async () => {
  const otherEnv = {...env, HMS_EUCHL_API_TOKEN: 'synthetic-other-token', HMS_EUCHL_ORGANIZATION_ID: id(99)};
  let calls = 0;
  const result = await auditHmsPlayerEmail({org: 'euchl', env: otherEnv, fetchImpl: async (url, options) => {
    assert.equal(options.headers.authorization, 'Bearer synthetic-other-token');
    if (++calls === 1) return json({organizationId: id(99)});
    assert.equal(new URL(url).searchParams.get('organizationId'), JSON.stringify(id(99)));
    return json([]);
  }});
  assert.equal(result.organizationVerified, true); assert.equal(result.completePopulation, false);
});
test('403/429 do not parse contact bodies, retry or invent zero counts', async () => {
  for (const status of [403, 429]) {
    let calls = 0;
    const result = await auditHmsPlayerEmail({org: 'phm', env, fetchImpl: async (url, options) => {
      assert.equal(options.method, 'GET'); assert.equal(options.redirect, 'error');
      return ++calls === 1 ? identity() : new Response('private source body', {status});
    }});
    assert.equal(calls, 2); assert.equal(result.registrationStatus, status);
    assert.equal(result.sample, undefined); assert.doesNotMatch(JSON.stringify(result), /private|synthetic-server-token/);
  }
});
test('fixed source URLs; hostile configured URL cannot receive credentials', async () => {
  assert.equal(registrationAuditUrl(PHM_ORGANIZATION_ID).origin, 'https://api.prod.hms.wootera.net');
  let calls = 0;
  const result = await auditHmsPlayerEmail({org: 'phm', env: {...env, HMS_API_BASE_URL: 'https://example.invalid'}, fetchImpl: async () => { calls++; }});
  assert.equal(calls, 0); assert.equal(result.implementationGate, 'blocked');
});
test('unexpected envelopes, foreign data, oversized bodies and transport errors are redacted', async () => {
  for (const payload of [{items: [row(1, 'a@example.invalid')]}, [{organizationId: id(99), ...row(1, 'a@example.invalid')}], Array(20_001).fill({})]) {
    let calls = 0;
    const result = await auditHmsPlayerEmail({org: 'phm', env, fetchImpl: async () => ++calls === 1 ? identity() : json(payload)});
    assert.equal(result.outcome, 'audit_failed_details_redacted'); assert.equal(result.sample, undefined);
  }
  for (const response of [() => new Response('x'.repeat(4 * 1024 * 1024 + 1)), () => { throw Error('private@example.invalid synthetic-server-token'); }]) {
    let calls = 0;
    const result = await auditHmsPlayerEmail({org: 'phm', env, fetchImpl: async () => ++calls === 1 ? identity() : response()});
    assert.equal(result.outcome, 'audit_failed_details_redacted'); assert.doesNotMatch(JSON.stringify(result), /@|synthetic-server-token/);
  }
});
test('approved diagnostic emits only aggregates and always exits unsuccessfully', async () => {
  const output = []; let calls = 0;
  const fetchImpl = async () => ++calls === 1 ? identity() : json([row(1, 'fictional@example.invalid')]);
  const args = ['--diagnostic-build-approved', '--org=phm'];
  assert.equal(await runDiagnostic({args, env: {...env, VERCEL_PROJECT_ID: 'other'}, fetchImpl, write: line => output.push(line)}), 1);
  assert.equal(calls, 0);
  assert.equal(await runDiagnostic({args, env: {...env, VERCEL_ENV: 'preview'}, fetchImpl, write: line => output.push(line)}), 1);
  assert.equal(calls, 0);
  assert.equal(await runDiagnostic({args: [], env, fetchImpl, write: line => output.push(line)}), 1);
  assert.equal(calls, 0);
  assert.equal(await runDiagnostic({args, env, fetchImpl, write: line => output.push(line)}), 1);
  assert.equal(calls, 2); assert.match(output.at(-1), /sample_only_pagination_unverified/);
  assert.doesNotMatch(output.join(''), /@|111111111111|synthetic-server-token/);
});
