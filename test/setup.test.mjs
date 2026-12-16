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
  // umask 022: the private mode must come from the script, not from the settings of the person.
  const run = sh('umask 022; state_set project p1; state_set project p2; state_set topic t; state_get project');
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
  assert.equal(sh('budget_amount TRY; budget_amount USD; budget_amount EUR; budget_amount GBP; budget_amount JPY; echo end').stdout, '45\n1\n1\n1\n\nend\n');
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

const FAKE = `
CALLS="$(mktemp)"
BILLING_LIST="\${BILLING_LIST-0X0X0X-111111-222222}"
gcloud() {
  echo "$*" >>"$CALLS"
  case "$*" in
    "config get-value account"*) echo "\${ACCOUNT-person@example.com}" ;;
    "billing accounts list"*) printf '%s' "$BILLING_LIST" ;;
    "billing accounts describe"*) echo "\${CURRENCY-TRY}" ;;
    "projects list"*) printf '%s' "\${OLD_PROJECT-}" ;;
    "projects describe"*) { [ "\${HAVE-0}" = 1 ] || [ "$3" = "\${HAVE_PROJECT-none}" ]; } && echo 123456789012 ;;
    "compute instances describe"*) [ "\${HAVE-0}" = 1 ] || [ "\${CLOUDSDK_CORE_PROJECT-}" = "\${HAVE_PROJECT-none}" ] ;;
    "billing budgets list"*) printf '%s' "\${BUDGETS-}" ;;
    "compute firewall-rules describe allow-ssh-from-iap"*) return 1 ;;
    "compute firewall-rules describe"*) return 0 ;;
    "compute ssh"*) [ "\${TUNNEL-1}" = 1 ] && echo "IAP works" ;;
    *) return 0 ;;
  esac
}
sleep() { :; }
`;
const calls = (run) => run.stdout.split('CALLS:\n')[1] ?? '';

test('setup precheck: without gcloud login it stops with one line and creates nothing', () => {
  const run = sh(`${FAKE}\nACCOUNT=""; LANGUAGE=en; precheck; echo after`);
  assert.equal(run.status, 1);
  assert.match(run.stderr, /STOPPED: /);
  assert.ok(!run.stdout.includes('after'));
});

test('setup billing: with no billing account it stops with the sign-up link, with two the person picks one', () => {
  const none = sh(`${FAKE}\nBILLING_LIST=""; LANGUAGE=en; precheck`);
  assert.equal(none.status, 1);
  assert.match(none.stderr, /console\.cloud\.google\.com\/billing/);
  const two = sh(`${FAKE}\nBILLING_LIST=$'AAAAAA-111111-222222\\nBBBBBB-333333-444444'; LANGUAGE=en; precheck; echo "B=$BILLING"`, { input: '2\n' });
  assert.match(two.stdout, /B=BBBBBB-333333-444444/);
});

test('setup confirmation: without the word nothing is created', () => {
  const run = sh(`${FAKE}\nLANGUAGE=en; confirm_plan; echo after`, { input: 'no\n' });
  assert.equal(run.status, 1);
  assert.ok(!run.stdout.includes('after'));
  assert.equal(sh(`${FAKE}\nLANGUAGE=en; confirm_plan; echo after`, { input: 'yes\n' }).status, 0);
});

test('setup firewall: the public rules are deleted only after the tunnel works', () => {
  const ok = sh(`${FAKE}\nLANGUAGE=en; close_firewall; echo CALLS:; cat "$CALLS"`);
  assert.match(calls(ok), /firewall-rules create allow-ssh-from-iap[^\n]*35\.235\.240\.0\/20/);
  assert.match(calls(ok), /firewall-rules delete default-allow-ssh/);
  const lines = calls(ok).split('\n');
  const at = (text) => lines.findIndex((line) => line.includes(text));
  assert.ok(at('firewall-rules create allow-ssh-from-iap') < at('compute ssh'), 'the tunnel needs the IAP rule, so the rule comes first');
  assert.ok(at('compute ssh') < at('firewall-rules delete default-allow-ssh'), 'the tunnel test comes before the first delete');
  const bad = sh(`${FAKE}\nTUNNEL=0; LANGUAGE=en; (close_firewall) || true; echo CALLS:; cat "$CALLS"`);
  assert.doesNotMatch(calls(bad), /firewall-rules delete/);
  assert.match(calls(bad), /compute ssh/, 'the tunnel was tried');
  assert.match(bad.stderr, /No firewall rule was deleted/);
});

test('setup resume: a second run creates no second project and no second server', () => {
  const run = sh(`${FAKE}\nLANGUAGE=en; BILLING=0X0X0X-111111-222222
step project make_project; step server make_server
HAVE=1; step project make_project; step server make_server
state_set done_project 0; state_set done_server 0; step project make_project; step server make_server
echo CALLS:; cat "$CALLS"`);
  assert.equal(calls(run).match(/projects create/g).length, 1);
  assert.equal(calls(run).match(/compute instances create/g).length, 1);
  assert.match(run.state, /^project=cardata-notify-[0-9a-f]{6}$/m);
});

test('setup resume: the project name is in the state file before the project is created', () => {
  const run = sh(`${FAKE}\nLANGUAGE=en; BILLING=0X0X0X-111111-222222; gcloud() { return 1; }; make_project`);
  assert.notEqual(run.status, 0);
  assert.match(run.state, /^project=cardata-notify-[0-9a-f]{6}$/m);
});

test('setup: a failed gcloud command prints how to continue, and the done steps stay done', () => {
  const run = sh(`${FAKE}
gcloud() {
  case "$*" in
    "config get-value account"*) echo person@example.com ;;
    "billing accounts list"*) echo 0X0X0X-111111-222222 ;;
    "billing accounts describe"*) echo TRY ;;
    "compute instances create"*) echo "quota error" >&2; return 1 ;;
    *describe*) return 1 ;;
    *) return 0 ;;
  esac
}
main`, { input: `en\n${ID}\n\nyes\n` });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /quota error[\s\S]*STOPPED: a command failed[\s\S]*bash deploy\/setup\.sh/);
  assert.match(run.state, /^done_project=1$/m);
  assert.doesNotMatch(run.state, /^done_server=1$/m);
});

test('setup: when a command in $( ) fails, the whole script prints one STOPPED line', () => {
  const run = sh(`${FAKE}\nrandom_hex() { return 1; }\nmain; echo after`, { input: `en\n${ID}\n\n` });
  assert.notEqual(run.status, 0);
  assert.deepEqual(run.stderr.match(/^STOPPED: .*$/gm), ['STOPPED: The script could not make a random topic name.']);
  assert.ok(!run.stdout.includes('after'));
});

test('setup project: when the system gives no random value, no project is created', () => {
  const run = sh(`${FAKE}\nrandom_hex() { return 1; }; LANGUAGE=en; BILLING=0X0X0X-111111-222222; (make_project) || true; echo CALLS:; cat "$CALLS"`);
  assert.match(run.stderr, /STOPPED: /);
  assert.doesNotMatch(calls(run), /projects create/);
  assert.doesNotMatch(run.state, /^project=/m);
});

// The text that gcloud prints when a project of another Google account has the name (read in the source of gcloud, 2026-12-16).
const TAKEN = 'ERROR: (gcloud.projects.create) Project creation failed. The project ID you specified is already in use by another project. Please try an alternative ID.';
// A gcloud that finds no project and does `create` for each try of `projects create`. The calls print at the end, also after a stop.
const projectRun = (create) => sh(`${FAKE}
N=0
gcloud() {
  echo "$*" >>"$CALLS"
  case "$*" in
    "projects describe"*) return 1 ;;
    "projects create"*) N=$((N + 1)); ${create} ;;
  esac
}
trap 'echo CALLS:; cat "$CALLS"' EXIT
LANGUAGE=en; BILLING=0X0X0X-111111-222222; make_project; echo after`);
const created = (run) => [...calls(run).matchAll(/^projects create (\S+) /gm)].map((match) => match[1]);

test('setup project: when another account has the project name, the script creates the project with a new name', () => {
  const run = projectRun(`[ "$N" -ge 2 ] || { echo "${TAKEN}" >&2; return 1; }`);
  assert.equal(run.status, 0, run.stderr);
  const names = created(run);
  assert.equal(names.length, 2);
  assert.match(names[1], /^cardata-notify-[0-9a-f]{6}$/);
  assert.notEqual(names[1], names[0]);
  assert.deepEqual(run.state.match(/^project=.*$/gm), [`project=${names[1]}`], 'the next run uses the new name');
  assert.match(calls(run), new RegExp(`^billing projects link ${names[1]} `, 'm'));
  assert.doesNotMatch(run.stderr, /already in use/, 'no error text for a problem that the script solved');
});

test('setup project: when 3 names in a row belong to another account, the script stops and shows the error text one time', () => {
  const run = projectRun(`echo "${TAKEN}" >&2; return 1`);
  assert.notEqual(run.status, 0);
  assert.equal(created(run).length, 3);
  assert.equal(run.stderr.split('already in use').length - 1, 1);
  assert.doesNotMatch(calls(run), /billing projects link/);
  assert.ok(!run.stdout.includes('after'));
});

test('setup project: after another error of the create command, the script shows the error text, tries no new name and keeps the name', () => {
  const run = projectRun('echo "ERROR: the quota is full" >&2; return 1');
  assert.notEqual(run.status, 0);
  const names = created(run);
  assert.equal(names.length, 1);
  assert.match(run.stderr, /ERROR: the quota is full/);
  assert.deepEqual(run.state.match(/^project=.*$/gm), [`project=${names[0]}`]);
});

test('setup precheck: without the gcloud tool it stops with one line', () => {
  const run = sh(`${FAKE}\nhave() { return 1; }; LANGUAGE=en; precheck; echo after`);
  assert.equal(run.status, 1);
  assert.match(run.stderr, /^STOPPED: gcloud was not found[^\n]*\n[^\n]*bash deploy\/setup\.sh\n$/);
  assert.ok(!run.stdout.includes('after'));
});

test('setup install: the server gets git, the repo, install.sh and the 4 values through the helper', () => {
  const run = sh(`${FAKE}\nLANGUAGE=tr; CLIENT_ID=${ID}; TOPIC=${TOPIC}; TIMEZONE=Europe/Istanbul; install_program; echo CALLS:; cat "$CALLS"`);
  const text = calls(run);
  assert.match(text, /sudo apt-get install -y -qq git/);
  assert.match(text, /git clone -q --branch main https:\/\/github\.com\/ahmetrende\/mini-bmw-cardata-notification\.git/);
  assert.match(text, /sudo env MINI_WATCH_FROM_SETUP=1 bash deploy\/install\.sh/, 'install.sh knows that the setup script runs it');
  assert.match(text, new RegExp(`write-config\\.mjs ${ID} ${TOPIC} tr Europe/Istanbul`));
  assert.match(text, /timedatectl set-timezone Europe\/Istanbul/);
  assert.ok(text.split('\n').filter(Boolean).every((line) => line.includes('--tunnel-through-iap')), 'each ssh uses the tunnel');
});

test('setup dry run: the whole script prints commands and writes no state', () => {
  const run = sh(`${FAKE}\nmain --dry-run`, { input: `en\n${ID}\n\n\n\n` });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /DRY-RUN: gcloud projects create cardata-notify-/);
  assert.match(run.stdout, /DRY-RUN: gcloud compute instances create cardata-server/);
  assert.match(run.stdout, /DRY-RUN: gcloud compute firewall-rules delete default-allow-ssh --quiet/);
  assert.match(run.stdout, /DRY-RUN: gcloud compute ssh cardata-server [^\n]*sudo env MINI_WATCH_FROM_SETUP=1 bash deploy\/install\.sh/);
  assert.match(run.stdout, /DRY-RUN: gcloud compute ssh cardata-server [^\n]*sudo mini-watch login/);
  assert.match(run.stdout, /DRY-RUN: gcloud compute ssh cardata-server [^\n]*sudo mini-watch ntfy-test/);
  assert.equal(run.state, '');
});

test('setup dry run: the only real gcloud commands are the 3 that read', () => {
  const run = sh(`${FAKE}\nmain --dry-run; echo CALLS:; cat "$CALLS"`, { input: `en\n${ID}\n\n` });
  assert.equal(run.status, 0, run.stderr);
  const lines = calls(run).split('\n').filter(Boolean);
  assert.ok(lines.length >= 3, 'the read commands ran');
  for (const line of lines) assert.match(line, /^(config get-value account|billing accounts list|billing accounts describe)/);
});

test('setup dry run: the output shows no Client ID and no topic name, and the phone step does not ask', () => {
  const run = sh(`${FAKE}\nmain --dry-run`, { input: `en\n${ID}\n\n` });
  assert.equal(run.status, 0, run.stderr);
  assert.ok(!run.stdout.includes(ID), 'no Client ID');
  assert.doesNotMatch(run.stdout, /mini-[0-9a-f]{18}/, 'no topic name');
  assert.match(run.stdout, /write-config\.mjs <client-id> <topic> en UTC/);
  assert.match(run.stdout, /Dry run: the real run shows the topic name here/);
  // The input has 3 answers. A question in the phone step finds no answer and stops the script.
  // So the status 0 above shows that the step does not ask. Without a terminal, bash prints no prompt to look for.
});

const SAVED = 'cardata-notify-abcdef';
const STATE_OF_A_STOPPED_RUN = `printf '%s\\n' language=en client_id=${ID} timezone=UTC topic=${TOPIC} billing=0X0X0X-111111-222222 project=${SAVED} done_confirm=1 >"$MINI_WATCH_SETUP_STATE"`;

test('setup resume: a new run of the whole script uses the project of the state file and creates no second project or server', () => {
  const run = sh(`${FAKE}\n${STATE_OF_A_STOPPED_RUN}\nmain; echo CALLS:; cat "$CALLS"`, { input: '\n', env: { HAVE_PROJECT: SAVED } });
  assert.equal(run.status, 0, run.stderr);
  const text = calls(run);
  assert.doesNotMatch(text, /projects create/);
  assert.doesNotMatch(text, /compute instances create/);
  assert.doesNotMatch(text, /projects list/, 'the script knows its project, so it does not look for an earlier setup');
  assert.match(text, new RegExp(`billing projects link ${SAVED} `));
  assert.deepEqual(run.state.match(/^project=.*$/gm), [`project=${SAVED}`]);
});

test('setup resume: without the state file, the project of an earlier setup stops the script before it creates a resource', () => {
  const run = sh(`${FAKE}\n( main ) || echo "exit=$?"; echo CALLS:; cat "$CALLS"`, { input: `en\n${ID}\n\nyes\n`, env: { OLD_PROJECT: 'cardata-notify-aaaaaa' } });
  assert.match(run.stdout, /exit=1/);
  assert.match(run.stderr, /the project of an earlier setup: cardata-notify-aaaaaa\. The script does not create a second server\./);
  assert.doesNotMatch(calls(run), /create|link|enable/);
  assert.doesNotMatch(run.state, /^project=/m);
  assert.doesNotMatch(run.stdout, /The script will create: 1 project/, 'the script stops before it asks the person to agree');
});

// The state file of an earlier run. A value can be wrong: the person changed the file, or a write failed.
const stateFile = (lines) => `printf '%s\\n' ${lines.map((line) => `'${line}'`).join(' ')} >"$MINI_WATCH_SETUP_STATE"`;

test('setup state: a time zone with a wrong form is ignored, and the script asks again', () => {
  const run = sh(`${stateFile([`client_id=${ID}`, 'timezone=UTC; touch x', `topic=${TOPIC}`])}\nLANGUAGE=en; ask_inputs; echo "TZ=[$TIMEZONE]"`, { input: 'UTC\n' });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /TZ=\[UTC\]/);
  assert.deepEqual(run.state.match(/^timezone=.*$/gm), ['timezone=UTC']);
});

test('setup state: a topic name with a wrong form is ignored, and the install, phone and start steps run again with a new name', () => {
  const state = stateFile([`client_id=${ID}`, 'timezone=UTC', 'topic=mini-x; touch x', 'done_install=1', 'done_phone=1', 'done_login=1', 'done_start=1']);
  const run = sh(`${state}\nLANGUAGE=en; ask_inputs; echo "TOPIC=[$TOPIC]"\nfor name in install phone login start; do echo "$name=[$(state_get done_$name)]"; done`);
  assert.equal(run.status, 0, run.stderr);
  const topic = /TOPIC=\[(mini-[0-9a-f]{18})\]/.exec(run.stdout)?.[1];
  assert.ok(topic, run.stdout);
  assert.deepEqual(run.state.match(/^topic=.*$/gm), [`topic=${topic}`]);
  assert.match(run.stdout, /install=\[\]\nphone=\[\]\nlogin=\[1\]\nstart=\[\]\n/, 'the server gets the new name, the person subscribes to it, the service starts with it');
});

test('setup state: a billing account with a wrong form is ignored, and the script finds the account again', () => {
  const run = sh(`${FAKE}\n${stateFile(['billing=not an account'])}\nLANGUAGE=en; precheck; echo "B=[$BILLING]"`);
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /B=\[0X0X0X-111111-222222\]/);
  assert.deepEqual(run.state.match(/^billing=.*$/gm), ['billing=0X0X0X-111111-222222']);
});

const STATE_WITH_A_FOREIGN_PROJECT = stateFile(['language=en', `client_id=${ID}`, 'timezone=UTC', `topic=${TOPIC}`, 'billing=0X0X0X-111111-222222', 'project=some-other-project', 'done_confirm=1', 'done_project=1', 'done_budget=1', 'done_server=1']);

test('setup state: a project name that the script did not make is ignored, and each step runs again for a new project', () => {
  const run = sh(`${FAKE}\n${STATE_WITH_A_FOREIGN_PROJECT}\nmain; echo CALLS:; cat "$CALLS"`, { input: 'yes\n\n' });
  assert.equal(run.status, 0, run.stderr);
  const text = calls(run);
  const name = /^projects create (cardata-notify-[0-9a-f]{6}) /m.exec(text)?.[1];
  assert.ok(name, 'the script creates a project with a name that it made');
  assert.doesNotMatch(text, /some-other-project/);
  assert.match(text, /^billing budgets create /m, 'the new project gets a budget alert');
  assert.match(text, /^compute instances create cardata-server /m, 'the new project gets a server');
  assert.match(run.stdout, /The script will create: 1 project/, 'the person agrees again before the script creates a resource');
  assert.deepEqual(run.state.match(/^project=.*$/gm), [`project=${name}`]);
});

test('setup state: with a project name that the script did not make, the project of an earlier setup stops the script', () => {
  const run = sh(`${FAKE}\n${STATE_WITH_A_FOREIGN_PROJECT}\n( main ) || echo "exit=$?"; echo CALLS:; cat "$CALLS"`, { input: 'yes\n\n', env: { OLD_PROJECT: 'cardata-notify-aaaaaa' } });
  assert.match(run.stdout, /exit=1/);
  assert.match(run.stderr, /the project of an earlier setup: cardata-notify-aaaaaa\./);
  assert.doesNotMatch(calls(run), /create|link|enable|compute/);
});

test('setup budget: a new run finds the budget of the project and creates no second budget', () => {
  const code = `${FAKE}\nLANGUAGE=en; BILLING=0X0X0X-111111-222222; PROJECT=${SAVED}; make_budget; echo CALLS:; cat "$CALLS"`;
  const have = sh(code, { env: { HAVE_PROJECT: SAVED, BUDGETS: 'projects/999999999999\nprojects/123456789012' } });
  assert.equal(have.status, 0, have.stderr);
  assert.doesNotMatch(calls(have), /budgets create/);
  const other = sh(code, { env: { HAVE_PROJECT: SAVED, BUDGETS: 'projects/1234567890123' } });
  assert.equal(calls(other).match(/budgets create/g).length, 1, 'the budget of another project does not count');
});

test('setup install: a folder without .git is not a repo, so the server clones again', () => {
  const run = sh(`${FAKE}\nLANGUAGE=en; CLIENT_ID=${ID}; TOPIC=${TOPIC}; TIMEZONE=UTC; install_program; echo CALLS:; cat "$CALLS"`);
  assert.match(calls(run), /test -d mini-bmw-cardata-notification\/\.git \|\| \{ rm -rf mini-bmw-cardata-notification && git clone -q --branch main /);
});

test('setup login: when the login command fails, the script tells that the code is valid for 5 minutes and the step stays open', () => {
  const run = sh(`${FAKE}\ngcloud() { echo "$*" >>"$CALLS"; case "$*" in *"mini-watch login"*) return 1 ;; esac; }\nLANGUAGE=en; ( step login login_step ) || echo "exit=$?"; echo "done=[$(state_get done_login)]"; echo CALLS:; cat "$CALLS"`);
  assert.match(run.stdout, /exit=1\ndone=\[\]/);
  assert.match(run.stderr, /The login did not finish\. The code is valid for 5 minutes\./);
  assert.match(calls(run), /--tunnel-through-iap --quiet --command=sudo mini-watch login/);
});

test('setup start: when no "Subscribed" line comes, the script names the portal switches, does not run doctor and the step stays open', () => {
  const run = sh(`${FAKE}\ngcloud() { echo "$*" >>"$CALLS"; case "$*" in *"Subscribed: "*) return 1 ;; esac; }\nLANGUAGE=en; ( step start start_service ) || echo "exit=$?"; echo "done=[$(state_get done_start)]"; echo CALLS:; cat "$CALLS"`);
  assert.match(run.stdout, /exit=1\ndone=\[\]/);
  assert.match(run.stderr, /The service did not connect to the stream\. Check that the two switches in the portal are on\./);
  assert.doesNotMatch(calls(run), /mini-watch doctor/);
});

test('setup start: the order is start, wait for "Subscribed", then doctor', () => {
  const run = sh(`${FAKE}\nLANGUAGE=en; step start start_service; echo "done=[$(state_get done_start)]"; echo CALLS:; cat "$CALLS"`);
  const lines = calls(run).split('\n');
  const at = (text) => lines.findIndex((line) => line.includes(text));
  assert.ok(at('systemctl restart mini-watch') > -1 && at('systemctl restart mini-watch') < at('Subscribed: ') && at('Subscribed: ') < at('mini-watch doctor'));
  assert.match(run.stdout, /done=\[1\]/);
});

test('setup: each Turkish message has an English message, and no step asks for a password or a card', () => {
  const source = readFileSync(setup, 'utf8');
  // Each call of m or fail, also in the middle of a line: `... || fail "..." "..."` and `ask "$(m "..." "...")"`.
  const messages = [...source.matchAll(/(?<![\w$-])(?:m|fail) "([^"]*)"(?: "([^"]*)")?/g)];
  assert.ok(messages.length >= 30, 'the pattern finds the messages');
  for (const [text, turkish, english] of messages) assert.ok(turkish && english, text);
  assert.doesNotMatch(source, /read -s/, 'no hidden input');
  for (const line of source.split('\n').filter((text) => /\bask "/.test(text))) assert.doesNotMatch(line, /password|parola|şifre|card|kart|code|kod/i, line);
});

test('setup install: the server clones the main branch, or the branch of MINI_WATCH_SETUP_BRANCH', () => {
  const code = `${FAKE}\nLANGUAGE=tr; CLIENT_ID=${ID}; TOPIC=${TOPIC}; TIMEZONE=Europe/Istanbul; install_program; echo CALLS:; cat "$CALLS"`;
  assert.match(calls(sh(code)), /git clone -q --branch main https:\/\/github\.com\/ahmetrende\/mini-bmw-cardata-notification\.git/);
  assert.match(calls(sh(code, { env: { MINI_WATCH_SETUP_BRANCH: 'setup-script' } })), /git clone -q --branch setup-script https:/);
  // The calls print at the end, also after a stop. Without that, the test sees no call and proves nothing.
  const bad = sh(`${FAKE}\ntrap 'echo CALLS:; cat "$CALLS"' EXIT\nLANGUAGE=en; CLIENT_ID=${ID}; TOPIC=${TOPIC}; TIMEZONE=UTC; install_program`, { env: { MINI_WATCH_SETUP_BRANCH: 'x; rm -rf y' } });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /^STOPPED: The branch name is not valid\./);
  assert.equal(calls(bad), '', 'no command goes to the server');
});

test('setup input: when the input ends, the script stops and does not ask again without end', () => {
  const run = sh('LANGUAGE=en; ask_client_id; echo after', { input: '' });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /^STOPPED: The script could not read your answer/);
  assert.ok(!run.stdout.includes('after'));
});

test('setup input: a last line without a line end is still an answer', () => {
  const run = sh('LANGUAGE=en; ask_client_id; echo "ID=$CLIENT_ID"', { input: ID });
  assert.match(run.stdout, new RegExp(`ID=${ID}`));
});

test('setup input: before the person chose a language, a stop message is in Turkish (the default)', () => {
  const run = sh('ask_language', { input: '' });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /^DURDU: /);
});

test('setup step: a step with a title prints the title when it runs, and nothing when it is done', () => {
  const run = sh('LANGUAGE=en; work() { echo ran; }; step one work "Sunucu açılıyor." "Creating the server."; step one work "Sunucu açılıyor." "Creating the server."');
  assert.equal(run.stdout, '==> Creating the server.\nran\n');
  assert.equal(sh('LANGUAGE=tr; work() { :; }; step one work "Sunucu açılıyor." "Creating the server."').stdout, '==> Sunucu açılıyor.\n');
});

test('setup: the long steps of the whole script have a title', () => {
  const run = sh(`${FAKE}\nmain --dry-run`, { input: `en\n${ID}\n\n\n\n` });
  for (const title of ['Creating the project', 'Setting the budget alert', 'Creating the server', 'Closing the server to the internet', 'Installing the program on the server', 'Starting the service', 'Sending a test notification']) {
    assert.ok(run.stdout.includes(`==> ${title}`), title);
  }
});

test('setup budget: the script tries the budget command again when the new project is not ready', () => {
  const code = 'sleep() { :; }\nN=0\ngcloud() { case "$*" in *"budgets create"*) N=$((N + 1)); [ "$N" -ge 3 ] ;; *describe*) echo TRY ;; esac; }\nLANGUAGE=en; BILLING=b; PROJECT=p; make_budget; echo "tries=$N"';
  const run = sh(code);
  assert.match(run.stdout, /tries=3\n$/);
  assert.match(run.stdout, /tries again in 15 seconds/);
});

test('setup budget: the script stops with a clear message when the budget command fails each time', () => {
  const run = sh('sleep() { :; }\ngcloud() { case "$*" in *"budgets create"*) return 1 ;; *describe*) echo TRY ;; esac; }\nLANGUAGE=en; BILLING=b; PROJECT=p; make_budget; echo not-reached');
  assert.notEqual(run.status, 0);
  assert.match(run.stderr + run.stdout, /STOPPED: The budget alert was not set\./);
  assert.doesNotMatch(run.stdout, /not-reached/);
});

test('setup confirmation: the list tells what the budget alert does', () => {
  const run = sh(`${FAKE}\nLANGUAGE=en; confirm_plan`, { input: 'yes\n' });
  assert.match(run.stdout, /Google sends you an e-mail when the cost comes near the limit\./);
  assert.match(run.stdout, /The alert does not stop the cost\./);
});

test('setup billing: with 2 accounts, an empty answer or a wrong number stops the script and saves no account', () => {
  const two = { BILLING_LIST: '0A0A0A-111111-222222\n0B0B0B-333333-444444' };
  for (const input of ['\n', '0\n', '3\n', '1.5\n']) {
    const run = sh(`${FAKE}\nLANGUAGE=en; precheck; echo "after=$BILLING"`, { input, env: two });
    assert.notEqual(run.status, 0, `answer ${JSON.stringify(input)}`);
    assert.match(run.stderr + run.stdout, /That was not a valid number\./);
    assert.doesNotMatch(run.stdout, /after=/);
  }
  const ok = sh(`${FAKE}\nLANGUAGE=en; precheck; echo "after=$BILLING"; echo "state=$(state_get billing)"`, { input: '2\n', env: two });
  assert.match(ok.stdout, /after=0B0B0B-333333-444444\nstate=0B0B0B-333333-444444\n/);
});

test('setup time zone: a name that the computer does not know stops the script and is not saved', async (t) => {
  const { existsSync } = await import('node:fs');
  if (!existsSync('/usr/share/zoneinfo')) return t.skip('this computer has no zoneinfo folder');
  const run = sh('LANGUAGE=en; ask_inputs; echo after', { input: `${ID}\nMars/Phobos\n` });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr + run.stdout, /The time zone was not found: Mars\/Phobos\. Example: Europe\/Istanbul\./);
  assert.doesNotMatch(run.stdout, /after/);
});

test('setup install: the time zone is set before install.sh, and a refused time zone is asked again at the next run', () => {
  const run = sh(`${FAKE}\nLANGUAGE=tr; CLIENT_ID=${ID}; TOPIC=${TOPIC}; TIMEZONE=Europe/Istanbul; install_program; echo CALLS:; cat "$CALLS"`);
  const lines = calls(run).split('\n');
  const at = (text) => lines.findIndex((line) => line.includes(text));
  assert.ok(at('timedatectl set-timezone') > -1 && at('timedatectl set-timezone') < at('deploy/install.sh'), 'the time zone comes first');
  const bad = sh(`${FAKE}\ngcloud() { case "$*" in *timedatectl*) return 1 ;; esac; }\nLANGUAGE=en; CLIENT_ID=${ID}; TOPIC=${TOPIC}; TIMEZONE=Mars/Phobos; state_set timezone Mars/Phobos; ( install_program ) || true; echo "saved=[$(state_get timezone)]"; echo CALLS:; cat "$CALLS"`);
  assert.match(bad.stdout, /saved=\[\]/);
  assert.match(bad.stderr + bad.stdout, /The time zone was not found: Mars\/Phobos/);
});

test('setup start: each run starts the service again, so the script sees a new "Subscribed" line', () => {
  const run = sh(`${FAKE}\nLANGUAGE=en; start_service; echo CALLS:; cat "$CALLS"`);
  assert.match(calls(run), /sudo systemctl enable mini-watch && sudo systemctl restart mini-watch/);
  assert.doesNotMatch(calls(run), /enable --now/);
});

test('setup budget: the script shows the error text of gcloud one time, and only when each try fails', () => {
  const run = sh('sleep() { :; }\ngcloud() { case "$*" in *"budgets create"*) echo "PERMISSION_DENIED: no access" >&2; return 1 ;; *describe*) echo TRY ;; esac; }\nLANGUAGE=en; BILLING=b; PROJECT=p; make_budget');
  assert.equal((run.stderr + run.stdout).split('PERMISSION_DENIED: no access').length - 1, 1);
  const later = sh('sleep() { :; }\nN=0\ngcloud() { case "$*" in *"budgets create"*) N=$((N + 1)); [ "$N" -ge 3 ] || { echo NOT_READY >&2; return 1; } ;; *describe*) echo TRY ;; esac; }\nLANGUAGE=en; BILLING=b; PROJECT=p; make_budget');
  assert.equal(later.status, 0);
  assert.doesNotMatch(later.stderr + later.stdout, /NOT_READY/);
});

test('setup dry run: the end does not tell that a test notification went to the phone', () => {
  const run = sh(`${FAKE}\nmain --dry-run`, { input: `en\n${ID}\n\n` });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /DRY-RUN: gcloud compute ssh cardata-server [^\n]*sudo mini-watch ntfy-test/);
  assert.doesNotMatch(run.stdout, /A test notification went to your phone/);
});

test('setup confirmation: yes and evet confirm in each language, with capital letters or spaces', () => {
  for (const [language, input] of [['en', 'Yes\n'], ['en', ' YES \n'], ['tr', 'Evet\n'], ['tr', 'EVET\n'], ['tr', 'yes\n'], ['en', 'evet\n']]) {
    const run = sh(`LANGUAGE=${language}; confirm_plan; echo after`, { input });
    assert.match(run.stdout, /after/, `${language} ${JSON.stringify(input)}`);
  }
  for (const input of ['\n', 'no\n', 'y\n', 'yes please\n']) {
    const run = sh('LANGUAGE=en; confirm_plan; echo after', { input });
    assert.doesNotMatch(run.stdout, /after/, JSON.stringify(input));
  }
});

test('setup confirmation: the list names the firewall change', () => {
  const run = sh('LANGUAGE=en; DRY_RUN=1; confirm_plan');
  assert.match(run.stdout, /SSH works only through the IAP tunnel of Google\. It deletes the 3 default firewall rules\./);
});

test('setup budget: for a currency that the script does not know, only a whole number is an amount', () => {
  const code = `${FAKE}\nLANGUAGE=en; BILLING=b; PROJECT=p; ( make_budget ) || echo "exit=$?"; echo CALLS:; cat "$CALLS"`;
  const bad = sh(code, { input: '1.5\n', env: { CURRENCY: 'JPY' } });
  assert.match(bad.stdout, /exit=1/);
  assert.match(bad.stderr, /The amount must be a whole number\./);
  assert.doesNotMatch(calls(bad), /budgets create/);
  const good = sh(code, { input: '150\n', env: { CURRENCY: 'JPY' } });
  assert.match(calls(good), /budgets create [^\n]*--budget-amount=150JPY/);
});

test('agents guide: it names the two confirmation words and tells what a dry run runs for real', () => {
  const guide = readFileSync(new URL('AGENTS.md', root), 'utf8');
  assert.match(guide, /types `yes` or `evet` before the script creates a resource/);
  assert.match(guide, /It asks the questions and runs 3 read commands of `gcloud`\. It creates nothing\./);
});
