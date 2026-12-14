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

const setup = fileURLToPath(new URL('deploy/setup.sh', root));
// Runs bash code after it loads the functions of setup.sh. `input` is what the person types.
function sh(code, { input = '', env = {} } = {}) {
  const dir = tmp();
  const run = spawnSync('bash', ['-c', `set -euo pipefail\nsource '${setup}'\n${code}`], {
    encoding: 'utf8', input, timeout: 30_000,
    env: { ...process.env, MINI_WATCH_SETUP_TEST: '1', MINI_WATCH_SETUP_STATE: join(dir, 'state'), ...env },
  });
  const state = (() => { try { return readFileSync(join(dir, 'state'), 'utf8'); } catch { return ''; } })();
  const mode = state ? statSync(join(dir, 'state')).mode & 0o777 : null;
  rmSync(dir, { recursive: true, force: true });
  return { ...run, state, mode };
}

test('setup: bash accepts the file', () => {
  assert.equal(spawnSync('bash', ['-n', setup]).status, 0);
});

test('setup state: a value survives, the last write wins, the file is private', () => {
  const run = sh('state_set project p1; state_set project p2; state_set topic t; state_get project');
  assert.equal(run.stdout.trim(), 'p2');
  assert.equal(run.mode, 0o600);
  assert.equal(sh('state_get nothing; echo end').stdout.trim(), 'end');
});

test('setup step: a done step does not run again', () => {
  const run = sh('work() { echo ran; }; step one work; step one work');
  assert.equal(run.stdout.match(/ran/g).length, 1);
});

test('setup client id: spaces and quotes are removed, a wrong value is asked again', () => {
  assert.equal(sh(`clean_id '  "${ID}" '`).stdout, ID);
  assert.equal(sh(`valid_client_id '${ID}' && echo yes`).stdout.trim(), 'yes');
  assert.notEqual(sh("valid_client_id 'abc; rm -rf x'").status, 0);
  const run = sh('LANGUAGE=en; ask_client_id; echo "ID=$CLIENT_ID"', { input: `wrong\n ${ID} \n` });
  assert.match(run.stdout, new RegExp(`ID=${ID}`));
});

test('setup topic and budget: a random topic of 23 characters, a known amount for 4 currencies', () => {
  assert.match(sh('new_topic').stdout, /^mini-[0-9a-f]{18}$/);
  assert.equal(sh('budget_amount TRY; budget_amount USD; budget_amount JPY; echo end').stdout, '45\n1\n\nend\n');
});

test('setup dry run: run prints the command and exists is false', () => {
  const run = sh('DRY_RUN=1; run gcloud projects create x; exists true || echo no');
  assert.equal(run.stdout, 'DRY-RUN: gcloud projects create x\nno\n');
});

test('setup topic: when the system gives no random value, the script stops and saves no topic', () => {
  const run = sh(`random_hex() { return 1; }; LANGUAGE=en; state_set client_id ${ID}; state_set timezone UTC; ask_inputs; echo after`);
  assert.equal(run.status, 1);
  assert.match(run.stderr, /STOPPED: /);
  assert.ok(!run.stdout.includes('after'));
  assert.doesNotMatch(run.state, /^topic=/m);
});

test('setup random: random_hex gives 2 characters for each byte, and a new value each time', () => {
  const run = sh('random_hex 9; echo; random_hex 9; echo; random_hex 3');
  const [first, second, short] = run.stdout.split('\n');
  assert.match(first, /^[0-9a-f]{18}$/);
  assert.match(second, /^[0-9a-f]{18}$/);
  assert.notEqual(first, second);
  assert.match(short, /^[0-9a-f]{6}$/);
});
