// Browser smoke test: signs in through the real UI (served by nginx, as in production),
// opens every screen, and records console errors, crashes, failed API calls and screenshots.
// Usage: BASE=http://localhost:8081 ADMIN_PW=... node e2e/browser-e2e.mjs
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.BASE || 'http://localhost:8081';
const OUT = 'e2e-results/screens';
mkdirSync(OUT, { recursive: true });
const results = [];
const record = (name, ok, detail = '') => {
  results.push({ name, ok, detail: String(detail).slice(0, 600) });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? '  -> ' + String(detail).slice(0, 400) : ''}`);
};

const ROUTES = ['/home', '/customers', '/analytics', '/leads', '/deals', '/lenders', '/products', '/reminders',
  '/team', '/settings', '/import', '/renewals', '/documents'];

async function apiToken(email, password) {
  const r = await fetch(BASE + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
  return (await r.json()).data?.token;
}

async function session(label, email, password, routes, viewport = { width: 1440, height: 900 }) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  let problems = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  page.on('pageerror', (e) => problems.push('crash: ' + e.message));
  page.on('response', (r) => {
    const u = r.url();
    if (r.status() >= 500 || (u.includes('/api/') && r.status() >= 400 && !u.includes('/api/auth/'))) {
      problems.push(`http ${r.status()} ${r.request().method()} ${u.replace(BASE, '')}`);
    }
  });
  page.on('requestfailed', (r) => problems.push(`request failed ${r.url().replace(BASE, '')} ${r.failure()?.errorText}`));

  await page.goto(BASE + '/');
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await page.locator('button.btn.pri').click();
  await page.waitForFunction(() => !document.querySelector('input[type=email]') || /incorrect|invalid|too many|wrong|cannot reach/i.test(document.body.innerText), null, { timeout: 15000 }).catch(() => { });
  await page.waitForLoadState('networkidle');
  const forced = await page.locator('input[autocomplete=new-password]').count();
  if (forced) {
    const pw = page.locator('input[type=password]');
    await pw.nth(0).fill(password); await pw.nth(1).fill(password + '-B'); await pw.nth(2).fill(password + '-B');
    await page.locator('button.btn.pri').click();
    await page.waitForLoadState('networkidle');
    record(`${label}: forced password change via UI`, (await page.locator('input[autocomplete=new-password]').count()) === 0);
  }
  const signedIn = (await page.locator('input[type=email]').count()) === 0;
  record(`${label}: signs in through the UI`, signedIn, `${page.url()} :: ${(await page.locator('body').innerText()).slice(0, 300)} :: ${problems.join(' | ')}`);
  await page.screenshot({ path: `${OUT}/${label}-after-login.png`, fullPage: true });
  if (!signedIn) { await browser.close(); return; }
  record(`${label}: sign-in screen had no errors`, problems.length === 0, problems.join(' | '));
  problems = [];

  for (const r of routes) {
    await page.goto(BASE + r);
    await page.waitForLoadState('networkidle').catch(() => { });
    await page.waitForTimeout(400);
    const body = (await page.locator('body').innerText()).trim();
    const landed = new URL(page.url()).pathname;
    const name = `${label}: ${r}`;
    record(`${name} renders`, body.length > 40 && !/Something went wrong|Unexpected Application Error/i.test(body), `${landed} :: ${body.slice(0, 160)}`);
    record(`${name} no console errors / failed calls`, problems.length === 0, problems.join(' | '));
    await page.screenshot({ path: `${OUT}/${label}${r.replace(/[/:]/g, '_')}.png`, fullPage: true });
    problems = [];
  }

  await page.reload();
  await page.waitForLoadState('networkidle');
  record(`${label}: stays signed in after hard reload`, (await page.locator('input[type=email]').count()) === 0);
  await page.goto(BASE + '/this/does/not/exist');
  await page.waitForLoadState('networkidle');
  record(`${label}: unknown URL falls back into the app`, new URL(page.url()).pathname === '/home', page.url());
  await browser.close();
}

const adminPw = process.env.ADMIN_PW || 'admin';
const token = await apiToken('admin@finotero.com', adminPw);
const extra = [];
if (token) {
  const get = async (p) => (await (await fetch(BASE + p, { headers: { Authorization: `Bearer ${token}` } })).json()).data;
  const asList = (d) => (Array.isArray(d) ? d : d?.content ?? []);
  const c = asList(await get('/api/v1/companies'))[0];
  const a = asList(await get('/api/v1/applications'))[0];
  const l = asList(await get('/api/v1/lenders'))[0];
  const p = asList(await get('/api/v1/products'))[0];
  if (c) extra.push(`/customers/${c.id}`);
  if (a) extra.push(`/file/${a.id}`);
  if (l) extra.push(`/lenders/${encodeURIComponent(l.name)}`);
  if (p) extra.push(`/products/${p.id}`);
}

await session('admin', 'admin@finotero.com', adminPw, [...ROUTES, ...extra]);
await session('agent', 'riya@finotero.com', process.env.AGENT_PW || 'demo1234', ['/home', '/customers', '/deals', '/leads', '/reminders', '/team', '/settings', '/import']);
await session('mobile', 'admin@finotero.com', adminPw, ['/home', '/customers'], { width: 390, height: 844 });

writeFileSync('e2e-results/browser.json', JSON.stringify(results, null, 2));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} browser checks passed`);
failed.forEach((f) => console.log(' - ' + f.name + ': ' + f.detail));
process.exit(failed.length ? 1 : 0);
