// Tests for the place name and the map link in the notifications (notify_location, places, location_lookup).
// No test sends a real request: fetch is replaced.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_CONFIG,
  NOMINATIM_URL,
  PLACE_RADIUS_M,
  Watcher,
  checkConfig,
  findPlace,
  lookupName,
  lookupPlace,
  mapsUrl,
  notify,
  resetLookup,
} from '../mini_watch.mjs';

const LAT = 'vehicle.cabin.infotainment.navigation.currentLocation.latitude';
const LON = 'vehicle.cabin.infotainment.navigation.currentLocation.longitude';
const LOCK = 'vehicle.cabin.door.status';
const KM = 'vehicle.vehicle.travelledDistance';
const DOOR = 'vehicle.cabin.door.row1.driver.isOpen';
const WIN = 'vehicle.cabin.window.row1.passenger.status';
const HOME = { name: 'Home', lat: 41.0, lon: 29.0 };
const MALL = { name: 'Mall', lat: 41.01, lon: 29.0, radius_m: 250 };
// About 111 m north of HOME for each 0.001 degree of latitude.
const near = (place, north) => ({ lat: place.lat + north / 111195, lon: place.lon });

const msg = (data) => Object.fromEntries(Object.entries(data).map(([k, v]) => [k, { value: v }]));

async function withFetch(answer, fn) {
  const originalFetch = globalThis.fetch;
  const originalLog = console.log;
  const requests = [];
  const lines = [];
  globalThis.fetch = async (url, options = {}) => {
    requests.push({ url: String(url), options, body: options.body === undefined ? undefined : String(options.body) });
    return answer(url, options);
  };
  console.log = (...args) => lines.push(args.slice(1).join(' '));
  try {
    return { result: await fn(), requests, lines };
  } finally {
    globalThis.fetch = originalFetch;
    console.log = originalLog;
  }
}
const json = (body, status = 200) => () => new Response(JSON.stringify(body), { status });

test('mapsUrl gives a Google Maps search link with 6 decimals', () => {
  assert.equal(mapsUrl({ lat: 48.8583701, lon: 2.2944813 }), 'https://www.google.com/maps/search/?api=1&query=48.858370%2C2.294481');
});

test('findPlace takes the nearest place inside its radius, the default radius is 150 m', () => {
  assert.equal(PLACE_RADIUS_M, 150);
  assert.equal(findPlace([HOME], near(HOME, 140))?.name, 'Home');
  assert.equal(findPlace([HOME], near(HOME, 160)), null);
  assert.equal(findPlace([HOME, MALL], near(MALL, -240))?.name, 'Mall', 'inside the 250 m of the mall');
  const wide = { name: 'Wide', lat: 41.003, lon: 29.0, radius_m: 2000 };
  assert.equal(findPlace([wide, HOME], near(HOME, 50))?.name, 'Home', 'the nearest wins');
  assert.equal(findPlace([], near(HOME, 0)), null);
});

test('lookupName uses road and district, else suburb and district, never the shop name', () => {
  assert.equal(lookupName({ name: 'A shop', address: { shop: 'A shop', road: 'Atatürk Bulvarı', suburb: 'Kızılay Mahallesi', town: 'Çankaya' } }), 'Atatürk Bulvarı, Çankaya');
  assert.equal(lookupName({ address: { suburb: 'Bahçelievler Mahallesi', town: 'Çankaya' } }), 'Bahçelievler Mahallesi, Çankaya');
  assert.equal(lookupName({ address: { road: 'Main Street', city: 'Springfield' } }), 'Main Street, Springfield');
  assert.equal(lookupName({ address: {} }), '');
  assert.equal(lookupName(null), '');
});

test('lookupName with location_lookup_poi takes the name of a big public place near the position, else road and district', () => {
  const pos = { lat: 41.1, lon: 29.0 };
  const address = { road: 'Maslak Ayazağa Caddesi', suburb: 'Huzur Mahallesi', town: 'Sarıyer' };
  const mall = { name: 'UNIQ Istanbul', category: 'shop', type: 'mall', lat: String(pos.lat + 60 / 111195), lon: String(pos.lon), address };
  assert.equal(lookupName(mall, pos), 'UNIQ Istanbul');
  assert.equal(lookupName({ ...mall, name: 'Ankara University', category: 'amenity', type: 'university' }, pos), 'Ankara University');
  assert.equal(lookupName({ ...mall, name: 'Caffè Nero', category: 'amenity', type: 'cafe' }, pos), 'Maslak Ayazağa Caddesi, Sarıyer', 'a cafe is not a big place');
  assert.equal(lookupName({ ...mall, name: 'Jolly Tours', category: 'shop', type: 'travel_agency' }, pos), 'Maslak Ayazağa Caddesi, Sarıyer', 'a shop in a mall is not a big place');
  assert.equal(lookupName({ ...mall, lat: String(pos.lat + 600 / 111195) }, pos), 'Maslak Ayazağa Caddesi, Sarıyer', 'more than 500 m away');
  assert.equal(lookupName({ ...mall, name: '  ' }, pos), 'Maslak Ayazağa Caddesi, Sarıyer', 'no name');
  assert.equal(lookupName({ ...mall, name: `UNIQ\n${'x'.repeat(80)}` }, pos).length, 60, 'one line, at most 60 characters');
  assert.equal(lookupName(mall), 'Maslak Ayazağa Caddesi, Sarıyer', 'without a position (setting off) as before');
});

test('lookupPlace with location_lookup_poi asks at the level of places (zoom 18, layer poi,address), without it at the street level', async () => {
  resetLookup();
  const pos = { lat: 41.1, lon: 29.0 };
  const answer = json({ name: 'UNIQ Istanbul', category: 'shop', type: 'mall', lat: '41.1005', lon: '29.0', address: { road: 'Maslak Ayazağa Caddesi', town: 'Sarıyer' } });
  const poi = await withFetch(answer, () => lookupPlace({ language: 'tr', location_lookup_poi: true }, pos, 5000));
  assert.equal(poi.result, 'UNIQ Istanbul');
  const url = new URL(poi.requests[0].url);
  assert.equal(url.searchParams.get('zoom'), '18');
  assert.equal(url.searchParams.get('layer'), 'poi,address');
  resetLookup();
  const street = await withFetch(answer, () => lookupPlace({ language: 'tr', location_lookup_poi: false }, pos, 6000));
  assert.equal(street.result, 'Maslak Ayazağa Caddesi, Sarıyer');
  const streetUrl = new URL(street.requests[0].url);
  assert.equal(streetUrl.searchParams.get('zoom'), '17');
  assert.equal(streetUrl.searchParams.has('layer'), false, 'the request without the setting is as before');
});

test('lookupPlace asks Nominatim once, keeps the answer and waits 2 s between requests', async () => {
  resetLookup();
  const pos = { lat: 48.8583701, lon: 2.2944813 };
  const answer = json({ address: { road: 'Atatürk Bulvarı', town: 'Çankaya' } });
  const first = await withFetch(answer, () => lookupPlace({ language: 'tr' }, pos, 1000));
  assert.equal(first.result, 'Atatürk Bulvarı, Çankaya');
  assert.equal(first.requests.length, 1);
  const url = new URL(first.requests[0].url);
  assert.equal(`${url.origin}${url.pathname}`, NOMINATIM_URL);
  assert.equal(url.searchParams.get('accept-language'), 'tr');
  assert.equal(url.searchParams.get('zoom'), '17');
  assert.match(first.requests[0].options.headers['User-Agent'], /^mini-bmw-cardata-notification\//);
  const again = await withFetch(answer, () => lookupPlace({ language: 'tr' }, { lat: 48.85837, lon: 2.29448 }, 1000.5));
  assert.equal(again.result, 'Atatürk Bulvarı, Çankaya', 'the same rounded position comes from the cache');
  assert.equal(again.requests.length, 0);
  const soon = await withFetch(answer, () => lookupPlace({ language: 'en' }, { lat: 40.0, lon: 30.0 }, 1001));
  assert.equal(soon.result, '', 'too soon after the last request');
  assert.equal(soon.requests.length, 0);
});

test('lookupPlace returns an empty name after an HTTP error, a bad answer or a network error, and the log shows no position', async () => {
  resetLookup();
  const pos = { lat: 41.123456, lon: 29.654321 };
  const http = await withFetch(() => new Response('busy', { status: 503 }), () => lookupPlace({}, pos, 100));
  assert.equal(http.result, '');
  assert.deepEqual(http.lines, ['Place lookup failed: HTTP 503.']);
  const bad = await withFetch(() => new Response('not json', { status: 200 }), () => lookupPlace({}, pos, 200));
  assert.equal(bad.result, '');
  const net = await withFetch(() => { throw new TypeError('fetch failed'); }, () => lookupPlace({}, pos, 300));
  assert.equal(net.result, '');
  assert.deepEqual(net.lines, ['Place lookup failed: TypeError.']);
  for (const line of [...http.lines, ...bad.lines, ...net.lines]) assert.doesNotMatch(line, /41\.12|29\.65/);
  const later = await withFetch(json({ address: { road: 'X', city: 'Y' } }), () => lookupPlace({}, pos, 400));
  assert.equal(later.result, 'X, Y', 'a failed answer is not kept');
});

test('checkConfig checks the new settings and does not show a position', () => {
  const ok = (extra) => checkConfig({ ...DEFAULT_CONFIG, ntfy_topic: 'mini-watch-test-topic-1234', ...extra });
  assert.doesNotThrow(() => ok({ notify_location: true, location_lookup: true, places: [HOME, MALL] }));
  assert.throws(() => ok({ notify_location: 'yes' }), /"notify_location" must be true or false/);
  assert.throws(() => ok({ location_lookup: 1 }), /"location_lookup" must be true or false/);
  assert.throws(() => ok({ location_lookup_poi: 'no' }), /"location_lookup_poi" must be true or false/);
  assert.equal(DEFAULT_CONFIG.location_lookup_poi, false);
  assert.throws(() => ok({ places: {} }), /"places" must be a list/);
  assert.throws(() => ok({ places: [{ ...HOME, name: '' }] }), /"places\[0\]\.name"/);
  assert.throws(() => ok({ places: [{ ...HOME, name: 'x'.repeat(41) }] }), /"places\[0\]\.name"/);
  assert.throws(() => ok({ places: [HOME, { ...HOME, lat: 91.123 }] }), (err) => /"places\[1\]\.lat"/.test(err.message) && !/91/.test(err.message));
  assert.throws(() => ok({ places: [{ ...HOME, lon: '29' }] }), /"places\[0\]\.lon"/);
  assert.throws(() => ok({ places: [{ ...HOME, radius_m: 5 }] }), /"places\[0\]\.radius_m"/);
});

test('notify passes the map link to Pushover (url, url_title) and to ntfy (click), and sends no link fields without it', async () => {
  const cfg = { ...DEFAULT_CONFIG, notify_service: 'both', ntfy_topic: 'mini-watch-test-topic-1234', pushover_token: 'a'.repeat(30), pushover_user: 'u'.repeat(30) };
  const answer = (url) => (String(url).includes('pushover') ? new Response('{"status":1,"request":"r1"}', { status: 200 }) : new Response('{"id":"m1","time":1,"expires":2}', { status: 200 }));
  const link = { url: mapsUrl({ lat: 41, lon: 29 }), title: 'Haritada aç' };
  const withLink = await withFetch(answer, () => notify(cfg, 'MINI kilitlendi', 'Her şey kapalı.\n📍 Ev', 'default', 'lock', 'locked', link));
  const push = new URLSearchParams(withLink.requests.find((r) => r.url.includes('pushover')).body);
  assert.equal(push.get('url'), link.url);
  assert.equal(push.get('url_title'), 'Haritada aç');
  assert.equal(push.get('message'), 'Her şey kapalı.\n📍 Ev');
  const ntfyBody = JSON.parse(withLink.requests.find((r) => !r.url.includes('pushover')).body);
  assert.equal(ntfyBody.click, link.url);
  const without = await withFetch(answer, () => notify(cfg, 'MINI', 'text', 'default', 'lock', 'locked'));
  const push2 = new URLSearchParams(without.requests.find((r) => r.url.includes('pushover')).body);
  assert.equal(push2.has('url'), false);
  assert.equal(push2.has('url_title'), false);
  assert.equal('click' in JSON.parse(without.requests.find((r) => !r.url.includes('pushover')).body), false);
});

// A watcher with a virtual clock in seconds and the notifications as log lines.
async function lockAtPlace(cfg, pos, fetchAnswer = () => { throw new Error('no request expected'); }) {
  let clock = 0;
  const watcher = new Watcher({ ...DEFAULT_CONFIG, timezone: 'UTC', lock_confirm: true, ...cfg }, { clock: () => clock, random: () => 0.5 });
  watcher.onData(msg({ [KM]: 100, [LOCK]: 'LOCKED', [WIN]: 'CLOSED' }), (clock = 0));
  watcher.onData(msg({ [KM]: 101 }), (clock = 60));
  watcher.onData(msg({ [DOOR]: true }), (clock = 120));
  watcher.onData(msg({ [DOOR]: false }), (clock = 125));
  watcher.onData(msg({ [LOCK]: 'SECURED', [LAT]: pos.lat, [LON]: pos.lon }), (clock = 130));
  clock = 135;
  const run = await withFetch(fetchAnswer, () => watcher.check());
  return { ...run, watcher };
}

test('the lock confirmation shows the place from "places" and sends no request', async () => {
  resetLookup();
  const { lines, requests } = await lockAtPlace({ notify_location: true, location_lookup: true, places: [HOME], language: 'tr' }, near(HOME, 20));
  assert.equal(requests.length, 0);
  assert.equal(lines.length, 1);
  assert.match(lines[0], /MINI kilitlendi: 📍 Home · Her şey kapalı\.( \(.*\))?$/);
});

test('the lock confirmation asks OpenStreetMap outside the places, and has no place line without a name', async () => {
  resetLookup();
  const far = near(HOME, 5000);
  const looked = await lockAtPlace({ notify_location: true, location_lookup: true, places: [HOME] }, far, json({ address: { road: 'Atatürk Bulvarı', town: 'Çankaya' } }));
  assert.equal(looked.requests.length, 1);
  assert.match(looked.lines.at(-1), /: 📍 Atatürk Bulvarı, Çankaya · Everything is closed/);
  resetLookup();
  const noLookup = await lockAtPlace({ notify_location: true, location_lookup: false, places: [HOME] }, far);
  assert.equal(noLookup.requests.length, 0);
  assert.doesNotMatch(noLookup.lines.at(-1), /📍/);
});

test('with notify_location off the notification text is as before', async () => {
  resetLookup();
  const off = await lockAtPlace({ notify_location: false, places: [HOME] }, near(HOME, 0));
  assert.equal(off.requests.length, 0);
  assert.doesNotMatch(off.lines.at(-1), /📍/);
  assert.match(off.lines.at(-1), /MINI locked: Everything is closed\.( \(.*\))?$/);
});

test('the open part notification and the reminder show the place', async () => {
  resetLookup();
  let clock = 0;
  const watcher = new Watcher({ ...DEFAULT_CONFIG, timezone: 'UTC', notify_location: true, places: [HOME] }, { clock: () => clock, random: () => 0.5 });
  watcher.onData(msg({ [KM]: 100 }), (clock = 0));
  watcher.onData(msg({ [KM]: 101 }), (clock = 60));
  watcher.onData(msg({ [WIN]: 'OPEN', [LAT]: HOME.lat, [LON]: HOME.lon }), (clock = 120));
  watcher.onData(msg({ [DOOR]: true }), (clock = 130));
  watcher.onData(msg({ [DOOR]: false }), (clock = 135));
  clock = 135 + 11 * 60;
  const first = await withFetch(() => { throw new Error('no request expected'); }, () => watcher.check());
  assert.match(first.lines.at(-1), /a part is open: 📍 Home · /);
  clock += 31 * 60;
  const reminder = await withFetch(() => { throw new Error('no request expected'); }, () => watcher.check());
  assert.match(reminder.lines.at(-1), /📍 Home · /);
  assert.match(reminder.lines.at(-1), /: 📍 Home · /);
});
