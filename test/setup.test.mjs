import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const helper = fileURLToPath(new URL('deploy/write-config.mjs', root));
const ID = '1a2b3c4d-1111-2222-3333-444455556666';
const TOPIC = 'mini-0123456789abcdef01';
const tmp = () => realpathSync(mkdtempSync(join(tmpdir(), 'mini-watch-setup-')));

function writeConfig(args, before = { client_id: 'YOUR-CLIENT-ID-FROM-THE-PORTAL', ntfy_topic: 'YOUR-RANDOM-TOPIC-NAME', language: 'en', timezone: '', lock_confirm: true }) {
  const dir = tmp();
  writeFileSync(join(dir, 'config.json'), JSON.stringify(before), { mode: 0o600 });
  const run = spawnSync('node', [helper, ...args], { encoding: 'utf8', env: { ...process.env, MINI_WATCH_DATA: dir } });
  const after = JSON.parse(readFileSync(join(dir, 'config.json'), 'utf8'));
  const mode = statSync(join(dir, 'config.json')).mode & 0o777;
  rmSync(dir, { recursive: true, force: true });
  return { run, after, mode };
}

test('write-config: sets the 4 keys, keeps the other keys and the mode', () => {
  const { run, after, mode } = writeConfig([ID, TOPIC, 'tr', 'Europe/Istanbul']);
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(after, { client_id: ID, ntfy_topic: TOPIC, language: 'tr', timezone: 'Europe/Istanbul', lock_confirm: true });
  assert.equal(mode, 0o600);
  assert.ok(!run.stdout.includes(ID) && !run.stdout.includes(TOPIC), 'the output shows no private value');
});

test('write-config: a wrong argument changes nothing and exits with 1', () => {
  for (const args of [['not-an-id', TOPIC, 'tr', ''], [ID, 'short', 'tr', ''], [ID, TOPIC, 'de', ''], [ID, TOPIC, 'tr', 'Europe/Ist anbul; rm'], [ID, TOPIC]]) {
    const { run, after } = writeConfig(args);
    assert.equal(run.status, 1, args.join(' '));
    assert.match(run.stderr, /^The [^\n]+\.\n$/, 'one line that names the reason, no stack trace');
    assert.equal(after.client_id, 'YOUR-CLIENT-ID-FROM-THE-PORTAL');
  }
});
