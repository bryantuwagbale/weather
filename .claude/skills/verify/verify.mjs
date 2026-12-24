// Opens the app at iPhone size on a saved forecast, goes through every screen, and fails on errors and on text that is cut off.
// Run: node .claude/skills/verify/verify.mjs [folder for the pictures]
// Ends with 0: all fine, 1: something to fix, 2: could not run. Nothing here goes online.
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cutText } from './cut-text.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url)), APP = join(HERE, '../../..'), HOME = 'http://localhost:8000', started = Date.now();
const need = createRequire(import.meta.url); let devices, browser;
try { let playwright; try { playwright = need('playwright'); } catch { playwright = need(join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'playwright')); } devices = playwright.devices; browser = await playwright.chromium.launch(); }   // close to this folder, or installed for the whole computer
catch (e) { console.error(`This needs Playwright and its Chromium. SKILL.md, next to this file, says how to get them.\n${e.message.split('\n')[0]}`); process.exit(2); }
const shots = process.argv[2] ? resolve(process.argv[2]) : mkdtempSync(join(tmpdir(), 'weather-verify-')); mkdirSync(shots, { recursive: true });

// The smallest iPhone, less the bars of Safari, and a new one. From the Home Screen the app has the whole screen, but the clock and the home bar lie on it.
const PHONES = [
  { id: 'se', name: 'iPhone SE, in Safari', width: 375, height: 553 },
  { id: '17', name: 'iPhone 17, from the Home Screen', width: 402, height: 874, insets: { top: 62, bottom: 34, left: 0, right: 0 } },
];

// THE SAMPLE: 2 made-up places on the same day, picked to be hard on the app. Each entry is what that service would send. The clock of the app stands still 10 minutes later.
const load = name => JSON.parse(readFileSync(join(HERE, 'sample', name + '.json'), 'utf8')), north = load('international-falls'), south = load('alice-springs');
const NOW = (north.forecast.current.time + 600) * 1000, RAIN = readFileSync(join(HERE, 'sample/rain.png'));
const MAP = { version: 8, sources: { towns: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } }, layers: [{ id: 'ground', type: 'background', paint: { 'background-color': '#10161f' } }, { id: 'towns', type: 'symbol', source: 'towns' }] };
const glance = f => ({ timezone: f.timezone, current: f.current, daily: { temperature_2m_max: [f.daily.temperature_2m_max[1]], temperature_2m_min: [f.daily.temperature_2m_min[1]] } });
const answer = url => {
  const q = url.searchParams, at = lat => (+lat < 0 ? south : north), place = at(q.get('latitude'));
  switch (url.host + url.pathname) {
    case 'api.open-meteo.com/v1/forecast': { if (q.has('hourly')) return place.forecast; const all = q.get('latitude').split(',').map(lat => glance(at(lat).forecast)); return all.length > 1 ? all : all[0]; }
    case 'air-quality-api.open-meteo.com/v1/air-quality': return place.air;
    case 'archive-api.open-meteo.com/v1/archive': return south.archive;
    case 'geocoding-api.open-meteo.com/v1/search': return /^I/.test(q.get('name')) ? north.cities : south.cities;
    case 'api.bigdatacloud.net/data/reverse-geocode-client': return north.name;
    case 'api.weather.gov/alerts/active': return q.has('event') ? north.warnings : north.alerts;
    case 'data.rcc-acis.org/StnMeta': return north.stations;
    case 'data.rcc-acis.org/StnData': return JSON.parse(q.get('params')).elems[0].smry ? north.records : north.days;
    case 'mesonet.agron.iastate.edu/data/gis/images/4326/hrrr/refd_1080.json': return north.model;
    case 'api.rainviewer.com/public/weather-maps.json': return south.radar;
    case 'tiles.openfreemap.org/styles/dark': return MAP;
  }
};
// What the app asks Open-Meteo for by name, and the sample does not have
const lacks = (url, json) => ['current', 'minutely_15', 'hourly', 'daily'].flatMap(part => (url.searchParams.get(part)?.split(',') ?? []).filter(name => ([json].flat()[0][part] ?? {})[name] == null).map(name => `${part}=${name}`));

const walk = async phone => {
  const size = { width: phone.width, height: phone.height }, { latitude, longitude, timezone } = north.forecast;
  const context = await browser.newContext({ ...devices['iPhone 13'], viewport: size, screen: size, deviceScaleFactor: 2, reducedMotion: 'reduce', locale: 'en-US', timezoneId: timezone, serviceWorkers: 'block', permissions: ['geolocation'], geolocation: { latitude, longitude } });
  const page = await context.newPage(), problems = new Map(); let screen = 'Start', count = 0, broken = 0, loading = 0, services = 'fine', waiting = [];
  const add = (what, text = '', px = 0) => { const p = problems.get(what) ?? { screen, texts: new Set(), px: 0 }; p.px = Math.max(p.px, px); if (text) p.texts.add(text); problems.set(what, p); };

  // ERRORS: what the app throws, what it writes to the console (it warns when it catches something), files that are not there, and calls the sample has no answer for
  page.on('pageerror', e => add(`Error: ${e.message}`));
  page.on('console', m => { if (services === 'fine' && /^(error|warning)$/.test(m.type()) && !/GPU stall|registration blocked by Playwright|Failed to load resource/.test(m.text())) add(`Console ${m.type()}: ${m.text().split('\n')[0].slice(0, 200)}`); });
  page.on('request', () => { loading++; }); for (const end of ['requestfinished', 'requestfailed']) page.on(end, () => { loading--; });
  await context.route('**/*', route => {
    const url = new URL(route.request().url()), headers = { 'access-control-allow-origin': '*' };
    if (url.origin === HOME) { const file = join(APP, decodeURIComponent(url.pathname), url.pathname.endsWith('/') ? 'index.html' : ''); if (existsSync(file)) return route.fulfill({ path: file }); add(`Missing file: ${url.pathname}`); return route.fulfill({ status: 404 }); }
    if (services === 'slow') return waiting.push(route); if (services === 'down') return route.abort();
    if (/\/\d+\/\d+\/\d+(\.png|\/2\/)/.test(url.pathname)) return route.fulfill({ body: RAIN, contentType: 'image/png', headers });
    const json = answer(url); if (!json) { add(`The sample has no answer for ${url.host}${url.pathname}`); return route.abort(); }
    for (const name of lacks(url, json)) add(`The sample has no ${name} for ${url.host}${url.pathname}`); return route.fulfill({ json, headers });
  });
  await page.clock.setFixedTime(NOW); page.setDefaultTimeout(10000);
  await page.addInitScript(`window.settled = () => { for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().endTime < Infinity) a.finish(); return (${cutText})(); }`);   // what moves comes to its end first
  if (phone.insets) { await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true })); await (await context.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: phone.insets }); }

  // Quiet: nothing has been loading for 2 frames, so the app has drawn what came in
  const quiet = async () => { const end = Date.now() + 10000; for (let still = 0; still < 2; still = loading > waiting.length ? 0 : still + 1) { if (Date.now() > end) throw new Error('still loading after 10 s'); await page.evaluate(() => new Promise(requestAnimationFrame)); } };
  const report = found => { for (const { what, text, px } of found) add(`Text ${what}`, text, px); };
  // A step brings the app somewhere. Once it is quiet there, the screen must not be empty, all text is looked at, and a picture is taken. `after` puts things back.
  const step = async (name, act, after) => {
    if (broken === 3) return; screen = name; count++;
    try { await act(); await quiet(); if (await page.evaluate(() => !document.querySelector('main > :not([hidden])').innerText.trim())) add(`${name} is an empty screen`); report(await page.evaluate(() => settled())); await page.screenshot({ path: join(shots, `${phone.id}-${String(count).padStart(2, '0')}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`) }); await after?.(); }
    catch (e) { add(`${name} did not work: ${e.message.replace(/\x1b\[\d+m/g, '').replace(/\s+/g, ' ').slice(0, 200)}`); if (++broken === 3) add('Stopped here, after 3 screens that did not work'); }
  };
  // Many states in a row, without a picture of each: go(i) runs in the page. Only the last one gets its sky painted, because that takes far longer than all the rest.
  const each = async (n, go) => report(await page.evaluate(`(() => {
    const go = ${go}, found = [], gl = WebGL2RenderingContext.prototype, { drawArrays, drawArraysInstanced } = gl, paint = on => Object.assign(gl, on ? { drawArrays, drawArraysInstanced } : { drawArrays() {}, drawArraysInstanced() {} });
    try { paint(false); for (let i = 0; i < ${n}; i++) { if (i === ${n} - 1) paint(true); go(i); found.push(...settled()); } } finally { paint(true); } return found;
  })()`));
  const press = (box, key) => `() => document.querySelector('${box}').dispatchEvent(new KeyboardEvent('keydown', { key: '${key}', bubbles: true }))`;
  const tab = async id => { await page.click(`nav a[href="#/${id}"]`); await page.waitForSelector(`#${id}:not([hidden])`); };
  const show = selector => page.evaluate(selector => { document.querySelector(selector).scrollIntoView({ behavior: 'instant' }); scrollBy(0, -12 - document.querySelector('#bar').offsetHeight); }, selector);   // just under the bar with the name
  const scroll = y => page.evaluate(y => scrollTo(0, y), y), openAll = () => page.evaluate(() => document.querySelectorAll('.day, .row, .full').forEach(d => { d.open = true; }));

  const today = async (place, open) => {
    await step(`${place} Today`, async () => { await open(); await page.waitForSelector('.forecast'); });
    for (const lens of ['Feels like', 'Rain', 'Wind', 'Temp']) await step(`${place} ${lens}`, async () => { await page.click(`[data-lens="${lens}"]`); await show('.forecast'); await page.evaluate(() => { document.querySelector('.hours').scrollLeft = 1e4; }); });
    await step(`${place} each hour`, async () => { await scroll(0); await each(35, press('.hours', 'ArrowRight')); });
    await step(`${place} a day open`, async () => { await openAll(); await show('.day'); });
    await step(`${place} Good to know`, () => show('.know'));
    await step(`${place} end of Today`, () => scroll(1e6));
  };
  const radar = place => step(`${place} Radar`, async () => { await tab('radar'); await page.waitForSelector('.player:not([hidden])'); await quiet(); await each(+await page.getAttribute('#time', 'max') + 1, `i => { const t = document.querySelector('#time'); t.value = i; t.dispatchEvent(new Event('input', { bubbles: true })); }`); });
  const year = async place => {
    await step(`${place} Year`, async () => { await tab('year'); await page.waitForSelector('.wheel'); });
    for (const y of await page.$$eval('[data-year]', all => all.map(b => b.dataset.year))) await step(`${place} ${y}`, async () => { await page.click(`[data-year="${y}"]`); await each(52, press('.wheel', 'ArrowUp')); });
    await step(`${place} Year, lower down`, () => show('.tiles'));
  };

  await step('First time', async () => { await page.goto(HOME + '/'); await page.waitForSelector('#city'); });
  await step('First time, search', async () => { await page.fill('#city', 'Alice'); await page.waitForSelector('.found'); });
  await today('North', () => page.click('[data-locate]'));
  await step('Alerts', async () => { await scroll(0); await page.click('#today .alert'); await openAll(); }, async () => { await page.click('[data-close]'); await (await page.$('[data-hint]'))?.click(); });   // the rest goes without "Add to Home Screen"
  await radar('North'); await year('North');
  await step('Places', () => tab('places'));
  await step('Celsius', async () => { await page.click('[data-metric-units="1"]'); await tab('today'); await openAll(); await show('.day'); await each(4, `i => document.querySelectorAll('[data-lens]')[i].click()`); }, async () => { await tab('places'); await page.click('[data-metric-units="0"]'); });
  await step('A long name', async () => { await page.fill('#city', 'Itto'); await page.waitForSelector('#places .found'); await page.click('[data-add="0"]'); await page.waitForSelector('.forecast'); await show('.forecast'); });
  await step('Add a city', async () => { await tab('places'); await page.fill('#city', 'Alice'); await page.waitForSelector('#places .found'); });
  await today('South', () => page.click('[data-add="0"]')); await radar('South'); await year('South');
  await step('Edit places', async () => { await tab('places'); await page.click('[data-edit]'); }, () => page.click('[data-edit]'));
  await step('Where the weather comes from', () => page.click('[data-about]'), () => page.click('[data-close]'));
  await step('Work clothes, dressed warmer', async () => { await page.fill('#workfrom', '2026-01-05'); await tab('today'); await page.click('[data-tune="1"]'); });

  // An hour later the services are slow, and then they do not answer: first with a saved forecast, then without one
  await step('An hour later, loading', async () => { services = 'slow'; await page.clock.setFixedTime(NOW + 36e5); await scroll(0); await page.click('[data-refresh]'); await page.waitForSelector('#bar .note:not(:empty)'); await show('.forecast'); });
  await step('No answer', async () => { services = 'down'; await Promise.all(waiting.splice(0).map(route => route.abort())); await scroll(0); await page.waitForFunction(() => !document.querySelector('#bar .busy')); });
  await step('No answer, nothing saved', async () => { await page.evaluate(() => Object.keys(localStorage).filter(k => k.includes('.fc.')).forEach(k => localStorage.removeItem(k))); await page.reload(); await page.waitForSelector('#today [data-refresh]'); });
  await step('No answer, Radar', () => tab('radar')); await step('No answer, Year', () => tab('year'));
  // Until here with Reduce Motion, which keeps the pictures quick. Now the sky moves.
  await step('Opened again, in motion', async () => { services = 'fine'; await page.emulateMedia({ reducedMotion: 'no-preference' }); await tab('today'); await page.reload(); await page.waitForSelector('.forecast'); await page.evaluate(async () => { for (let i = 0; i < 20; i++) await new Promise(requestAnimationFrame); }); });
  await context.close(); return { problems, count };
};

const results = await Promise.all(PHONES.map(walk)); await browser.close();
let total = 0;
PHONES.forEach((phone, i) => {
  const { problems } = results[i]; total += problems.size; console.log(`\n${phone.name}, ${phone.width} x ${phone.height}: ${problems.size ? `${problems.size} to fix` : 'fine'}`);
  for (const [what, { screen, texts, px }] of problems) { const some = [...texts].slice(0, 4).map(t => `"${t.length > 60 ? t.slice(0, 60) + '…' : t}"`).join(', '); console.log(`  [${screen}] ${what}${px ? `, by ${px} px` : ''}${some ? `: ${some}${texts.size > 4 ? ` and ${texts.size - 4} more` : ''}` : ''}`); }
});
console.log(`\n${total ? 'FAILED' : 'PASSED'}: ${results.reduce((n, r) => n + r.count, 0)} screens in ${Math.round((Date.now() - started) / 1000)} s. Pictures: ${shots}`);
process.exitCode = total ? 1 : 0;
