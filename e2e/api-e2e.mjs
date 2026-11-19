// End-to-end API checks against a running Finotero stack (demo profile).
// Usage: BASE=http://localhost:8081 node e2e/api-e2e.mjs
// Runs every check, never stops early, writes e2e-results/api.json and exits 1 if anything failed.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';

const BASE = process.env.BASE || 'http://localhost:8081';
const ADMIN = process.env.ADMIN_EMAIL || 'admin@finotero.com';
const ADMIN_PW = process.env.ADMIN_PW || 'admin';
const NEW_PW = 'E2e-Strong-Pass-1';
const results = [];
const rnd = Math.random().toString(36).slice(2, 8);

function record(name, ok, detail = '') {
  results.push({ name, ok, detail: String(detail).slice(0, 400) });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail && !ok ? '  -> ' + String(detail).slice(0, 300) : ''}`);
}

async function call(method, path, { token, body, raw, headers = {} } = {}) {
  const h = { ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  let payload;
  if (raw !== undefined) { payload = raw; }
  else if (body !== undefined) { h['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await fetch(BASE + path, { method, headers: h, body: payload });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { }
  return { status: res.status, json, text, headers: res.headers };
}
const data = (r) => r.json?.data;
const list = (r) => { const d = data(r); return Array.isArray(d) ? d : (d?.content ?? []); };

async function check(name, fn) {
  try { await fn(); } catch (e) { record(name, false, 'threw: ' + (e?.stack || e)); }
}
function expectStatus(name, r, ...want) {
  const ok = want.includes(r.status);
  record(name, ok, ok ? '' : `got ${r.status}: ${r.text.slice(0, 250)}`);
  return ok;
}
// A 500 is always a bug: the API should explain what was wrong.
function no500(name, r) {
  record(name + ' (no 500)', r.status < 500, `got ${r.status}: ${r.text.slice(0, 250)}`);
}

async function login(email, password) {
  return call('POST', '/api/auth/login', { body: { email, password } });
}

let admin, adminRefresh, agentToken;
const ids = {};

await check('health endpoint is up', async () => {
  const r = await call('GET', '/actuator/health');
  expectStatus('health endpoint is up', r, 200);
  record('health hides internals', !/db|diskSpace|components/.test(r.text), r.text);
});

await check('unauthenticated access', async () => {
  expectStatus('GET /api/v1/companies without token -> 401', await call('GET', '/api/v1/companies'), 401);
  expectStatus('garbage bearer token -> 401', await call('GET', '/api/v1/companies', { token: 'abc.def.ghi' }), 401);
  const none = Buffer.from('{"alg":"none"}').toString('base64url') + '.' + Buffer.from('{"sub":"admin@finotero.com"}').toString('base64url') + '.';
  expectStatus('alg=none token -> 401', await call('GET', '/api/v1/companies', { token: none }), 401);
});

await check('login validation', async () => {
  expectStatus('wrong password -> 401', await login(ADMIN, 'nope-nope'), 401);
  expectStatus('unknown user -> 401', await login(`ghost-${rnd}@x.com`, 'whatever1'), 401);
  const bad = await login('not-an-email', 'x');
  expectStatus('malformed email -> 400', bad, 400);
  const empty = await call('POST', '/api/auth/login', { raw: '{', headers: { 'Content-Type': 'application/json' } });
  expectStatus('malformed JSON body -> 400', empty, 400);
  const emailCase = await login(ADMIN.toUpperCase(), ADMIN_PW);
  expectStatus('login email is case-insensitive', emailCase, 200);
});

await check('first login forces password change', async () => {
  const r = await login(ADMIN, ADMIN_PW);
  if (!expectStatus('admin login', r, 200)) return;
  const d = data(r);
  record('mustChangePassword flagged on first login', d.mustChangePassword === true, JSON.stringify(d));
  const blocked = await call('GET', '/api/v1/companies', { token: d.token });
  expectStatus('API blocked until password changed -> 403', blocked, 403);
  expectStatus('/api/auth/me allowed before change', await call('GET', '/api/auth/me', { token: d.token }), 200);
  expectStatus('too-short new password -> 400', await call('POST', '/api/auth/change-password', { token: d.token, body: { currentPassword: ADMIN_PW, newPassword: 'short' } }), 400);
  expectStatus('wrong current password -> 400', await call('POST', '/api/auth/change-password', { token: d.token, body: { currentPassword: 'wrong', newPassword: NEW_PW } }), 400);
  expectStatus('change password', await call('POST', '/api/auth/change-password', { token: d.token, body: { currentPassword: ADMIN_PW, newPassword: NEW_PW } }), 200);
  expectStatus('old password no longer works', await login(ADMIN, ADMIN_PW), 401);
  const again = await login(ADMIN, NEW_PW);
  expectStatus('login with new password', again, 200);
  admin = data(again).token; adminRefresh = data(again).refreshToken;
  record('no forced change after update', data(again).mustChangePassword === false);
});

if (!admin) { finish(); }

const LISTS = ['/api/auth/me', '/api/v1/companies', '/api/v1/deals', '/api/v1/applications', '/api/v1/leads',
  '/api/v1/lenders', '/api/v1/products', '/api/v1/meetings', '/api/v1/settings', '/api/v1/users',
  '/api/v1/communications/email/status', '/api/v1/credit-analyses',
  '/api/v1/doc-checklist-items', '/api/v1/company-documents', '/api/v1/lender-documents', '/api/v1/disbursements',
  '/api/v1/imports', '/api/v1/lead-change-requests/pending', '/api/v1/deals/drive/status'];
for (const p of LISTS) {
  await check('GET ' + p, async () => expectStatus('GET ' + p + ' -> 200', await call('GET', p, { token: admin }), 200));
}

await check('demo data present', async () => {
  const companies = list(await call('GET', '/api/v1/companies', { token: admin }));
  const lenders = list(await call('GET', '/api/v1/lenders', { token: admin }));
  const products = list(await call('GET', '/api/v1/products', { token: admin }));
  const users = list(await call('GET', '/api/v1/users', { token: admin }));
  record('demo customers seeded (8)', companies.length >= 8, companies.length);
  record('demo lenders seeded', lenders.length >= 2, lenders.length);
  record('demo products seeded', products.length >= 2, products.length);
  ids.lenders = lenders.map((l) => l.id); ids.products = products.map((p) => p.id);
  ids.agent = users.find((u) => /riya/i.test(u.email))?.id;
  ids.otherAgent = users.find((u) => /arjun/i.test(u.email))?.id;
});

await check('customer -> deal -> lender file lifecycle', async () => {
  const c = await call('POST', '/api/v1/companies', { token: admin, body: { name: `E2E Traders ${rnd}`, entityType: 'PRIVATE_LIMITED_COMPANY', contactEmail: `owner-${rnd}@example.com`, contactPhone: '+91 98765 43210' } });
  if (!expectStatus('create company', c, 200, 201)) return;
  ids.company = data(c).id;
  expectStatus('get company', await call('GET', `/api/v1/companies/${ids.company}`, { token: admin }), 200);
  const upd = await call('PUT', `/api/v1/companies/${ids.company}`, { token: admin, body: { name: `E2E Traders ${rnd} (edited)`, entityType: 'PARTNERSHIP_FIRM_LLP' } });
  expectStatus('update company', upd, 200);

  const d = await call('POST', '/api/v1/deals', { token: admin, body: { companyId: ids.company, amountRequested: 5000000, productId: ids.products[0], assignedToId: ids.agent, remarks: 'e2e' } });
  if (!expectStatus('create deal (assigned to agent riya)', d, 200, 201)) return;
  ids.deal = data(d).id;
  const putDeal = await call('PUT', `/api/v1/deals/${ids.deal}`, { token: admin, body: { companyId: ids.company, amountRequested: 6000000, productId: ids.products[0], assignedToId: ids.agent, cadence: 'weekly', mandateStatus: 'drafted', mandateFeePct: 1.5 } });
  expectStatus('update deal', putDeal, 200);

  const a = await call('POST', '/api/v1/applications', { token: admin, body: { dealId: ids.deal, lenderId: ids.lenders[0], productId: ids.products[0], loggedAmount: 6000000 } });
  if (!expectStatus('create lender file (application)', a, 200, 201)) return;
  ids.app = data(a).id;
  const dup = await call('POST', '/api/v1/applications', { token: admin, body: { dealId: ids.deal, lenderId: ids.lenders[0], productId: ids.products[0] } });
  expectStatus('duplicate active file for same lender+product refused', dup, 400, 409);

  const illegal = await call('PATCH', `/api/v1/applications/${ids.app}/status`, { token: admin, body: { newStatus: 'DISBURSED' } });
  expectStatus('illegal stage jump MEETING->DISBURSED rejected', illegal, 400, 409, 422);

  const status0 = data(a).status;
  const path = ['MEETING', 'MANDATE', 'DOCS', 'LOGIN', 'FEEDBACK', 'PD', 'SANCTION', 'TS', 'DISBPEND'];
  for (const s of path.slice(path.indexOf(status0) + 1)) {
    if (s === 'SANCTION' || s === 'TS') {
      await call('PUT', `/api/v1/applications/${ids.app}`, { token: admin, body: { sanctionedAmount: 5500000, loggedAmount: 6000000 } });
    }
    const r = await call('PATCH', `/api/v1/applications/${ids.app}/status`, { token: admin, body: { newStatus: s, reason: 'e2e' } });
    if (!expectStatus(`move file to ${s}`, r, 200)) break;
  }
  const disb = await call('POST', `/api/v1/applications/${ids.app}/disbursements`, { token: admin, body: { disbursedOn: new Date().toISOString().slice(0, 10), amount: 2000000, reference: 'UTR123' } });
  expectStatus('record a disbursement tranche', disb, 200, 201);
  const neg = await call('POST', `/api/v1/applications/${ids.app}/disbursements`, { token: admin, body: { disbursedOn: '2026-01-01', amount: -5 } });
  expectStatus('negative disbursement -> 400', neg, 400);
  const hist = await call('GET', `/api/v1/applications/${ids.app}/history`, { token: admin });
  expectStatus('stage history readable', hist, 200);
  record('stage history recorded each move', (list(hist).length || 0) >= 3, list(hist).length);
});

await check('validation and error contract', async () => {
  const cases = [
    ['company without name', 'POST', '/api/v1/companies', { entityType: 'SOLE_PROPRIETORSHIP' }],
    ['company bad entity type', 'POST', '/api/v1/companies', { name: 'X', entityType: 'BANANA' }],
    ['company bad email', 'POST', '/api/v1/companies', { name: 'X', entityType: 'SOLE_PROPRIETORSHIP', contactEmail: 'nope' }],
    ['deal negative amount', 'POST', '/api/v1/deals', { companyId: ids.company, amountRequested: -1 }],
    ['deal fee > 100%', 'POST', '/api/v1/deals', { companyId: ids.company, mandateFeePct: 250 }],
    ['deal bad cadence', 'POST', '/api/v1/deals', { companyId: ids.company, cadence: 'hourly' }],
    ['lender payout > 100', 'POST', '/api/v1/lenders', { name: 'L', payoutPct: 101 }],
    ['meeting missing date', 'POST', '/api/v1/meetings', { title: 'x' }],
    ['lead without name', 'POST', '/api/v1/leads', { phone: '1' }],
    ['deal for non-existent company', 'POST', '/api/v1/deals', { companyId: '00000000-0000-0000-0000-000000000000' }],
  ];
  for (const [n, m, p, b] of cases) {
    const r = await call(m, p, { token: admin, body: b });
    expectStatus(n + ' -> 4xx', r, 400, 404, 409, 422);
    record(n + ' has a readable message', typeof r.json?.message === 'string' && r.json.message.length > 0, r.text.slice(0, 200));
  }
  expectStatus('unknown id -> 404', await call('GET', '/api/v1/companies/00000000-0000-0000-0000-000000000000', { token: admin }), 404);
  expectStatus('non-UUID id -> 400', await call('GET', '/api/v1/companies/not-a-uuid', { token: admin }), 400);
  expectStatus('unknown route -> 404', await call('GET', '/api/v1/nope', { token: admin }), 404);
  no500('wrong content type', await call('POST', '/api/v1/companies', { token: admin, raw: 'name=x', headers: { 'Content-Type': 'text/plain' } }));
  no500('wrong method', await call('PATCH', '/api/v1/companies', { token: admin, body: {} }));
  const big = await call('POST', '/api/v1/companies', { token: admin, body: { name: 'B'.repeat(20000), entityType: 'SOLE_PROPRIETORSHIP' } });
  no500('20k-char company name', big);
  const xss = await call('POST', '/api/v1/companies', { token: admin, body: { name: `<img src=x onerror=alert(1)> ${rnd}`, entityType: 'SOLE_PROPRIETORSHIP' } });
  expectStatus('HTML in names stored as text (React escapes it)', xss, 200, 201);
  ids.xss = data(xss)?.id;
  const unicode = await call('POST', '/api/v1/companies', { token: admin, body: { name: `श्री गणेश ट्रेडर्स ${rnd} — “quotes”`, entityType: 'SOLE_PROPRIETORSHIP' } });
  expectStatus('Unicode / Hindi names', unicode, 200, 201);
  record('Unicode round-trips intact', data(unicode)?.name?.startsWith('श्री गणेश'), data(unicode)?.name);
});

await check('communications', async () => {
  expectStatus('GET communications for a customer', await call('GET', `/api/v1/communications?companyId=${ids.company}`, { token: admin }), 200);
});

await check('leads', async () => {
  const l = await call('POST', '/api/v1/leads', { token: admin, body: { name: `Lead ${rnd}`, companyName: `Lead Co ${rnd}`, phone: '9999999999', source: 'Referral', productId: ids.products[0], assignedToId: ids.agent } });
  if (!expectStatus('create lead', l, 200, 201)) return;
  ids.lead = data(l).id;
  const conv = await call('POST', `/api/v1/leads/${ids.lead}/convert`, { token: admin, body: { entityType: 'SOLE_PROPRIETORSHIP' } });
  expectStatus('convert lead to customer+deal', conv, 200, 201);
  const conv2 = await call('POST', `/api/v1/leads/${ids.lead}/convert`, { token: admin, body: { entityType: 'SOLE_PROPRIETORSHIP' } });
  expectStatus('converting twice is refused', conv2, 400, 409);
});

await check('meetings', async () => {
  const m = await call('POST', '/api/v1/meetings', { token: admin, body: { title: 'E2E call', meetingAt: new Date(Date.now() + 86400000).toISOString(), kind: 'call', dealId: ids.deal } });
  if (!expectStatus('create meeting', m, 200, 201)) return;
  expectStatus('delete meeting', await call('DELETE', `/api/v1/meetings/${data(m).id}`, { token: admin }), 200, 204);
});

await check('settings', async () => {
  const s = await call('GET', '/api/v1/settings', { token: admin });
  const put = await call('PUT', '/api/v1/settings', { token: admin, body: data(s) || {} });
  expectStatus('save settings unchanged', put, 200);
});

await check('team management', async () => {
  const email = `newagent-${rnd}@finotero.com`;
  const u = await call('POST', '/api/v1/users', { token: admin, body: { name: 'New Agent', email, role: 'AGENT', temporaryPassword: 'Temp-pass-123' } });
  if (!expectStatus('admin creates agent', u, 200, 201)) return;
  const dup = await call('POST', '/api/v1/users', { token: admin, body: { name: 'Dup', email: email.toUpperCase(), role: 'AGENT', temporaryPassword: 'Temp-pass-123' } });
  expectStatus('duplicate email (different case) -> 409', dup, 409);
  const me = data(await call('GET', '/api/auth/me', { token: admin }));
  const self = await call('PUT', `/api/v1/users/${me.id}`, { token: admin, body: { name: me.name || 'Admin', role: 'AGENT', isActive: true } });
  expectStatus('admin cannot demote self', self, 400);
  const lg = await login(email, 'Temp-pass-123');
  const t = data(lg)?.token;
  const deact = await call('PUT', `/api/v1/users/${data(u).id}`, { token: admin, body: { name: 'New Agent', role: 'AGENT', isActive: false } });
  expectStatus('deactivate agent', deact, 200);
  expectStatus('deactivated agent token stops working', await call('GET', '/api/auth/me', { token: t }), 401, 403);
  expectStatus('deactivated agent cannot log in', await login(email, 'Temp-pass-123'), 401);
});

await check('agent permissions', async () => {
  const r = await login('riya@finotero.com', 'demo1234');
  if (!expectStatus('demo agent riya logs in', r, 200)) return;
  agentToken = data(r).token;
  if (data(r).mustChangePassword) {
    await call('POST', '/api/auth/change-password', { token: agentToken, body: { currentPassword: 'demo1234', newPassword: NEW_PW } });
    agentToken = data(await login('riya@finotero.com', NEW_PW)).token;
  }
  expectStatus('agent cannot list users -> 403', await call('GET', '/api/v1/users', { token: agentToken }), 403);
  expectStatus('agent cannot create users -> 403', await call('POST', '/api/v1/users', { token: agentToken, body: { name: 'x', email: `x${rnd}@x.com`, role: 'ADMIN', temporaryPassword: 'Temp-pass-123' } }), 403);
  const settings = data(await call('GET', '/api/v1/settings', { token: admin }));
  expectStatus('agent cannot change settings -> 403', await call('PUT', '/api/v1/settings', { token: agentToken, body: settings }), 403);
  expectStatus('agent cannot import -> 403', await call('GET', '/api/v1/imports', { token: agentToken }), 403);
  expectStatus('agent cannot delete customers -> 403', await call('DELETE', `/api/v1/companies/${ids.xss || ids.company}`, { token: agentToken }), 403);
  const deals = list(await call('GET', '/api/v1/deals', { token: agentToken }));
  const allDeals = list(await call('GET', '/api/v1/deals', { token: admin }));
  record('agent sees their own deals', deals.some((d) => d.id === ids.deal), `agent sees ${deals.length}/${allDeals.length}`);
  const foreign = allDeals.find((d) => d.assignedToId && d.assignedToId !== ids.agent);
  if (foreign) {
    const apps = list(await call('GET', '/api/v1/applications', { token: admin })).filter((a) => a.dealId === foreign.id);
    if (apps[0]) {
      expectStatus("agent cannot move another agent's file -> 403/404",
        await call('PATCH', `/api/v1/applications/${apps[0].id}/status`, { token: agentToken, body: { newStatus: 'HOLD' } }), 403, 404);
      expectStatus("agent cannot delete another agent's file -> 403/404",
        await call('DELETE', `/api/v1/applications/${apps[0].id}`, { token: agentToken }), 403, 404);
    }
    expectStatus("agent cannot delete another agent's deal -> 403/404", await call('DELETE', `/api/v1/deals/${foreign.id}`, { token: agentToken }), 403, 404);
  } else record('found a deal owned by another agent to probe', false, 'none in demo data');
  expectStatus('agent can move own file to HOLD', await call('PATCH', `/api/v1/applications/${ids.app}/status`, { token: agentToken, body: { newStatus: 'HOLD', reason: 'agent test' } }), 200);
});

await check('session handling', async () => {
  const r = await call('POST', '/api/auth/refresh', { body: { refreshToken: adminRefresh } });
  if (!expectStatus('refresh token issues new tokens', r, 200)) return;
  const fresh = data(r);
  expectStatus('reusing an old refresh token is refused', await call('POST', '/api/auth/refresh', { body: { refreshToken: adminRefresh } }), 401);
  expectStatus('access token from before refresh no longer valid', await call('GET', '/api/auth/me', { token: admin }), 401);
  admin = fresh.token;
  expectStatus('new access token works', await call('GET', '/api/auth/me', { token: admin }), 200);
  expectStatus('logout', await call('POST', '/api/auth/logout', { body: { refreshToken: fresh.refreshToken } }), 200);
  expectStatus('refresh after logout refused', await call('POST', '/api/auth/refresh', { body: { refreshToken: fresh.refreshToken } }), 401);
  expectStatus('access token after logout refused', await call('GET', '/api/auth/me', { token: admin }), 401);
  admin = data(await login(ADMIN, NEW_PW)).token;
});

await check('excel import', async () => {
  for (const [file, label] of [['e2e-results/import-small.xlsx', 'small workbook'], ['e2e-results/import-big.xlsx', '~1.1 MB workbook'], ['e2e-results/import-8mb.xlsx', '~8 MB workbook on a 512 MB heap']]) {
    if (!existsSync(file)) { record(`import ${label}: fixture missing`, false, file); continue; }
    const fd = new FormData();
    fd.append('file', new Blob([readFileSync(file)]), file.split('/').pop());
    const res = await fetch(BASE + '/api/v1/imports/preview', { method: 'POST', headers: { Authorization: `Bearer ${admin}` }, body: fd });
    const text = await res.text();
    record(`import preview ${label} -> ${res.status}`, res.status < 300, text.slice(0, 250));
    if (res.status < 300) { try { ids.batch ??= JSON.parse(text).data?.id; } catch { } }
  }
  {
    const fd = new FormData();
    fd.append('file', new Blob([Buffer.alloc(11 * 1024 * 1024, 1)]), 'huge.xlsx');
    const res = await fetch(BASE + '/api/v1/imports/preview', { method: 'POST', headers: { Authorization: `Bearer ${admin}` }, body: fd });
    const t = await res.text();
    record('11 MB file refused with the limit in the message', res.status === 413 && t.includes('10 MB'), `${res.status} ${t.slice(0, 200)}`);
  }
  const junk = new FormData();
  junk.append('file', new Blob([Buffer.from('this is not excel')]), 'fake.xlsx');
  const r = await fetch(BASE + '/api/v1/imports/preview', { method: 'POST', headers: { Authorization: `Bearer ${admin}` }, body: junk });
  record('non-Excel file -> 4xx with message', r.status >= 400 && r.status < 500, `${r.status} ${(await r.text()).slice(0, 200)}`);
  if (ids.batch) {
    const rows = await call('GET', `/api/v1/imports/${ids.batch}/rows`, { token: admin });
    expectStatus('import rows readable', rows, 200);
    const commit = await call('POST', `/api/v1/imports/${ids.batch}/commit`, { token: admin, body: {} });
    record(`import commit -> ${commit.status}`, commit.status < 500, commit.text.slice(0, 250));
  }
});

await check('soft deletes', async () => {
  expectStatus('delete lender file', await call('DELETE', `/api/v1/applications/${ids.app}`, { token: admin }), 200, 204);
  expectStatus('deleted file is gone', await call('GET', `/api/v1/applications/${ids.app}`, { token: admin }), 404);
  expectStatus('delete deal', await call('DELETE', `/api/v1/deals/${ids.deal}`, { token: admin }), 200, 204);
  expectStatus('delete customer', await call('DELETE', `/api/v1/companies/${ids.company}`, { token: admin }), 200, 204);
  expectStatus('deleted customer is gone', await call('GET', `/api/v1/companies/${ids.company}`, { token: admin }), 404);
});

await check('brute-force lockout', async () => {
  for (let i = 0; i < 5; i++) await login('arjun@finotero.com', 'wrong-' + i);
  const r = await login('arjun@finotero.com', 'demo1234');
  expectStatus('account locked after 5 wrong passwords (even with right one) -> 429', r, 429);
  const adminStill = await login(ADMIN, NEW_PW);
  expectStatus('other users from same IP still get in', adminStill, 200);
});

await check('concurrency', async () => {
  const c = data(await call('POST', '/api/v1/companies', { token: admin, body: { name: `Race ${rnd}`, entityType: 'SOLE_PROPRIETORSHIP' } }));
  const d = data(await call('POST', '/api/v1/deals', { token: admin, body: { companyId: c.id } }));
  const tries = await Promise.all(Array.from({ length: 8 }, () =>
    call('POST', '/api/v1/applications', { token: admin, body: { dealId: d.id, lenderId: ids.lenders[1] ?? ids.lenders[0], productId: ids.products[0] } })));
  const ok = tries.filter((t) => t.status < 300).length;
  record('8 simultaneous identical file creates -> exactly 1 wins', ok === 1, tries.map((t) => t.status).join(','));
  record('losers get 409, not 500', tries.every((t) => t.status < 500), tries.map((t) => t.status).join(','));
});

finish();

function finish() {
  mkdirSync('e2e-results', { recursive: true });
  writeFileSync('e2e-results/api.json', JSON.stringify(results, null, 2));
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} API checks passed`);
  if (failed.length) { console.log('FAILED:'); failed.forEach((f) => console.log(' - ' + f.name + ': ' + f.detail)); }
  process.exit(failed.length ? 1 : 0);
}
