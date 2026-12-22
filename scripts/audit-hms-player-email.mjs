// Temporary server-only audit. Not imported by an API, client or normal build.
import {pathToFileURL} from 'node:url';
import {organizationConfig} from '../src/app/organizations.js';

const uuid = value => typeof value === 'string' && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(value);
const own = (value, key) => Object.hasOwn(value, key);
const MAX_BYTES = 4 * 1024 * 1024;
const MAX_ROWS = 20_000;

// Requesting only the pre-existing, documented registration read. No endpoint
// discovery, personal browser session, write, token copy or arbitrary destination.
export function registrationAuditUrl(organizationId) {
  if (!uuid(organizationId)) throw Error('invalid_scope');
  const url = new URL('https://api.prod.hms.wootera.net/admin/entities');
  const params = {
    entity: 'SeasonPlayerRegistration',
    relations: 'Player(firstName,lastName,logoUrl,playerId,email),Player>Teams(name,logoUrl,teamId),Season(name,seasonId,playerRegFeeMandatory,playerRegFee),Season>Competition(name,logoUrl,competitionId)',
    extraAttributes: '',
    onlyAttributes: 'seasonPlayerRegistrationId,createdAt,updatedAt,updatedBy,isAccepted,isPaid,isConfirmed,paymentMethod',
    search: '', leanRelations: '1', role: 'SYSTEM_ADMIN',
    organizationId: JSON.stringify(organizationId),
  };
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return url;
}

export function summarizeRegistrationSample(rows, organizationId) {
  if (!Array.isArray(rows) || rows.length > MAX_ROWS) throw Error('unsupported_envelope');
  const players = new Map();
  const result = {
    rowsObserved: rows.length, playersObserved: 0, rowsWithoutPlayerId: 0,
    repeatedPlayerRows: 0, rowsWithEmailField: 0,
    playersWithEmail: 0, playersMissingEmail: 0, playersWithInvalidEmail: 0,
    playersWithConflictingEmails: 0, duplicateEmailGroups: 0,
    playersSharingEmail: 0,
  };
  for (const row of rows) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) throw Error('invalid_row');
    const player = row.Player;
    for (const value of [row.organizationId, player?.organizationId]) {
      if (value !== undefined && String(value).toLowerCase() !== organizationId.toLowerCase()) throw Error('foreign_organization');
    }
    if (!player || typeof player !== 'object' || Array.isArray(player)) { result.rowsWithoutPlayerId++; continue; }
    if (own(player, 'email')) result.rowsWithEmailField++;
    if (!uuid(player.playerId)) { result.rowsWithoutPlayerId++; continue; }
    const id = player.playerId.toLowerCase();
    if (players.has(id)) result.repeatedPlayerRows++;
    const entry = players.get(id) ?? {emails: new Set(), invalid: false};
    const email = player.email;
    if (email !== null && email !== undefined && email !== '') {
      // Conservative audit comparison: preserve case and aliases. The actual HMS
      // lookup normalization is not verified and must not be invented here.
      if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) entry.invalid = true;
      else entry.emails.add(email);
    }
    players.set(id, entry);
  }
  const emails = new Map();
  for (const [id, player] of players) {
    if (player.invalid) result.playersWithInvalidEmail++;
    if (player.emails.size) result.playersWithEmail++;
    else if (!player.invalid) result.playersMissingEmail++;
    if (player.emails.size > 1) result.playersWithConflictingEmails++;
    for (const email of player.emails) { const ids = emails.get(email) ?? new Set(); ids.add(id); emails.set(email, ids); }
  }
  const sharedPlayers = new Set();
  for (const ids of emails.values()) if (ids.size > 1) { result.duplicateEmailGroups++; for (const id of ids) sharedPlayers.add(id); }
  result.playersSharingEmail = sharedPlayers.size;
  result.playersObserved = players.size;
  // Only booleans and counts leave this function; no original keys or values.
  result.fields = {playerId: players.size > 0, email: result.rowsWithEmailField > 0};
  result.completePopulation = false;
  result.scope = 'registration-response-sample';
  result.emailComparison = 'exact-case-sensitive';
  return result;
}

async function boundedJson(response) {
  const declared = Number(response.headers.get('content-length'));
  if (declared > MAX_BYTES) { await response.body?.cancel(); throw Error('response_limit'); }
  const reader = response.body?.getReader();
  if (!reader) throw Error('empty_response');
  let size = 0;
  const chunks = [];
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) throw Error('response_limit');
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } finally { await reader.cancel().catch(() => {}); }
}

export async function auditHmsPlayerEmail({org, env = process.env, fetchImpl = fetch} = {}) {
  const report = {version: 1, organizationVerified: false, completePopulation: false, implementationGate: 'blocked'};
  try {
    // Explicit org is required; organizationConfig never substitutes PHM for an
    // unknown or unconfigured organization.
    const config = organizationConfig(org, env);
    if (!config.token) { report.outcome = 'integration_not_configured'; return report; }
    const base = new URL(env.HMS_API_BASE_URL || 'https://public-api.prod.hms.wootera.net/api/v1');
    if (base.href.replace(/\/$/, '') !== 'https://public-api.prod.hms.wootera.net/api/v1') throw Error('origin');
    const get = url => fetchImpl(url, {
      method: 'GET', redirect: 'error', signal: AbortSignal.timeout(15_000),
      headers: {authorization: 'Bearer ' + config.token, accept: 'application/json'},
    });
    const organization = await get(base.href.replace(/\/$/, '') + '/organization');
    report.organizationStatus = organization.status;
    if (!organization.ok) { await organization.body?.cancel(); report.outcome = 'organization_unavailable'; return report; }
    const identity = await boundedJson(organization);
    if (!uuid(identity?.organizationId) || identity.organizationId.toLowerCase() !== config.id.toLowerCase()) {
      report.outcome = 'organization_mismatch'; return report;
    }
    report.organizationVerified = true;
    const response = await get(registrationAuditUrl(config.id));
    report.registrationStatus = response.status;
    if (!response.ok) {
      await response.body?.cancel();
      report.outcome = [401, 403].includes(response.status) ? 'integration_access_denied' : 'registration_unavailable';
      return report;
    }
    report.sample = summarizeRegistrationSample(await boundedJson(response), config.id);
    report.outcome = 'sample_only_pagination_unverified';
    // Even HTTP 200 is not a full org directory or proof of pagination. No guessed
    // pagination parameters and no false zero counts on 403 or unknown envelopes.
    return report;
  } catch {
    report.outcome = 'audit_failed_details_redacted';
    return report;
  }
}

export async function runDiagnostic({args = process.argv.slice(2), env = process.env, fetchImpl = fetch, write = line => process.stdout.write(line + '\n')} = {}) {
  let report = {version: 1, outcome: 'explicit_approval_required', implementationGate: 'blocked'};
  if (args.length === 2 && args[0] === '--diagnostic-build-approved' && /^--org=[a-z][a-z0-9-]{1,39}$/.test(args[1]) && env.VERCEL_ENV === 'production' && env.VERCEL_PROJECT_ID === 'prj_BlCu86WpDG3wOoF6BC3GGpMJccHw') {
    report = await auditHmsPlayerEmail({org: args[1].slice(6), env, fetchImpl});
  }
  write('MY_HERO_EMAIL_AUDIT ' + JSON.stringify(report));
  // Deliberately fail even on success. A diagnostic build must never become a
  // deployable application or promote production aliases.
  return 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await runDiagnostic();
}
