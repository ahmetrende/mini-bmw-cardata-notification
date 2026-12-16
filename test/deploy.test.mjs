// The files in deploy/, install.sh and the guides must agree on the log clean-up.
// The wrapper deploy/mini-watch must accept the commands of the guides.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

const wrapper = read('deploy/mini-watch');

test('wrapper: ntfy-check and pushover-test are allowed commands, and all arguments go to the program', () => {
  assert.match(wrapper, /^ {2}login \| ntfy-test \| ntfy-check \| pushover-test \| doctor\) ;;$/m);
  assert.match(wrapper, /^exec runuser -u miniwatch -- .*\/mini_watch\.mjs "\$@"$/m);
  assert.match(wrapper, /Usage: sudo mini-watch login \| ntfy-test \| ntfy-check <id> \| pushover-test \| doctor"/);
  const usage = wrapper.split('\n').filter((text) => text.startsWith('#   sudo mini-watch '));
  assert.deepEqual(
    usage.map((text) => text.split(/\s+/)[3]),
    ['login', 'ntfy-test', 'ntfy-check', 'pushover-test', 'doctor'],
  );
  assert.equal(new Set(usage.map((text) => text.indexOf(' # '))).size, 1, 'the comments start in the same column');
});

test('wrapper: each "sudo mini-watch <command>" in the guides is an allowed command, and the program knows it', () => {
  const allowed = wrapper.match(/^ {2}(login \|[^)]*)\) ;;$/m)[1].split(' | ');
  const files = ['README.md', 'README.tr.md', 'AGENTS.md', ...readdirSync(new URL('docs/en/', root)).map((file) => `docs/en/${file}`), ...readdirSync(new URL('docs/tr/', root)).map((file) => `docs/tr/${file}`)];
  const used = new Set(files.flatMap((file) => [...read(file).matchAll(/sudo mini-watch ([a-z-]+)/g)].map((match) => match[1])));
  assert.ok(used.has('pushover-test') && used.has('ntfy-test'), [...used].join(', '));
  for (const command of used) assert.ok(allowed.includes(command), `${command} is used in a guide but the wrapper refuses it`);
  const usage = read('mini_watch.mjs').match(/Usage: node mini_watch\.mjs ([^']+)'/)[1];
  for (const command of allowed) assert.ok(usage.includes(command), `${command} is missing in the usage text of the program`);
});

test('wrapper: without sudo, ntfy-check exits with 2 (no conclusion), the other commands with 1', () => {
  assert.match(wrapper, /if \[ "\$\{1:-\}" = ntfy-check \]; then exit 2; fi\n {2}exit 1\nfi/);
});

// Runs the wrapper as a normal user. It stops before it reads a file or runs the program.
test('wrapper: the exit codes without sudo', { skip: process.getuid?.() === 0 ? 'the test user is root' : false }, () => {
  const script = fileURLToPath(new URL('deploy/mini-watch', root));
  for (const [args, status] of [
    [['ntfy-check', 'abc123def456'], 2],
    [['ntfy-check'], 2],
    [['ntfy-test'], 1],
    [['pushover-test'], 1],
    [['doctor'], 1],
    [[], 1],
  ]) {
    const out = spawnSync('sh', [script, ...args], { encoding: 'utf8' });
    assert.equal(out.status, status, `${args.join(' ')}: ${out.stderr}`);
    assert.match(out.stderr, /^Run it with sudo: sudo mini-watch /);
  }
});

const service = read('deploy/mini-watch-log-clean.service');
const days = service.match(/--vacuum-time=(\d+)d\b/)?.[1];

test('log clean-up: the journal and the syslog files use the same number of days', () => {
  assert.ok(days, 'the service has --vacuum-time=<N>d');
  assert.equal(service.match(/-mtime \+(\d+)\b/)?.[1], days);
});

test('log clean-up: the timer runs at 05:00 and catches a missed run', () => {
  const timer = read('deploy/mini-watch-log-clean.timer');
  assert.match(timer, /^OnCalendar=\*-\*-\* 05:00:00$/m);
  assert.match(timer, /^Persistent=true$/m);
  assert.match(timer, /^WantedBy=timers\.target$/m);
});

test('log clean-up: install.sh installs both files and starts the timer', () => {
  const script = read('deploy/install.sh');
  assert.match(script, /deploy\/mini-watch-log-clean\.service/);
  assert.match(script, /deploy\/mini-watch-log-clean\.timer/);
  assert.match(script, /systemctl --quiet enable --now mini-watch-log-clean\.timer/);
});

test('log clean-up: the guides name the same number of days', () => {
  assert.match(read('docs/en/05-operations.md'), new RegExp(`log of the last ${days} days`));
  assert.match(read('docs/tr/05-isletim.md'), new RegExp(`son ${days} günün log`));
  assert.match(read('docs/en/04-server-setup.md'), new RegExp(`log of the last ${days} days`));
  assert.match(read('docs/tr/04-sunucu-kurulumu.md'), new RegExp(`Son ${days} günün log`));
});

// ---- install.sh: the health check after the restart ----

// Runs wait_healthy of install.sh in bash with `set -euo pipefail`, as the script does. journalctl is a fake: it prints
// `before` lines, the "Subscribed" line (when `subscribed` is true) and `after` more lines. The car sends many messages,
// so a real log has many lines after "Subscribed". Returns "healthy" or "unhealthy".
function healthCheck({ subscribed, after }) {
  const source = read('deploy/install.sh').match(/^wait_healthy\(\) \{\n[\s\S]*?^\}$/m)[0];
  const script = [
    'set -euo pipefail',
    // The wait is whole seconds. With 1 second, a clock that goes to the next second before the first check ends the
    // wait without a check. So the case that must find the line gets 5 seconds. It returns at the first check.
    `HEALTH_WAIT_S=${subscribed ? 5 : 1}`,
    'sleep() { :; }',
    `journalctl() { ${subscribed ? 'echo "Subscribed: qos0";' : ''} seq 1 ${after}; }`,
    source,
    'if wait_healthy 0; then echo healthy; else echo unhealthy; fi',
  ].join('\n');
  const run = spawnSync('bash', ['-c', script], { encoding: 'utf8', timeout: 30_000 });
  assert.equal(run.status, 0, run.stderr);
  return run.stdout.trim();
}

test('install.sh health check: it sees "Subscribed" in a short log and in a busy log (more lines than a pipe holds)', () => {
  assert.equal(healthCheck({ subscribed: true, after: 3 }), 'healthy');
  // grep -q would stop at the first match. journalctl then gets SIGPIPE, and pipefail made the check fail (14 Nov 2026).
  assert.equal(healthCheck({ subscribed: true, after: 60000 }), 'healthy');
});

test('install.sh health check: without "Subscribed" the service is not healthy', () => {
  assert.equal(healthCheck({ subscribed: false, after: 3 }), 'unhealthy');
  assert.equal(healthCheck({ subscribed: false, after: 60000 }), 'unhealthy');
});

// ---- install.sh --rollback: the health check after the restart, and the choice of the release ----

// Runs the "--rollback" block of install.sh in bash with `set -euo pipefail`. The functions and commands that touch the
// server are fakes that print what they get. `healthy` and `previous` ('' = no release before) pick the case.
// Returns { status, stdout, stderr }.
function rollback({ healthy, previous }) {
  const block = read('deploy/install.sh').match(/^if \[ "\$\{1:-\}" = "--rollback" \]; then\n[\s\S]*?^fi$/m)[0];
  const script = [
    'set -euo pipefail',
    'HEALTH_WAIT_S=120',
    'current_release() { echo /opt/mini-watch/releases/20261214-100000-bbbbbbb; }',
    `previous_release() { echo '${previous}'; }`,
    'switch_to() { echo "switch_to $1"; }',
    'systemctl() { echo "systemctl $*"; }',
    `wait_healthy() { echo "wait_healthy $1"; ${healthy ? 'return 0' : 'return 1'}; }`,
    'set -- --rollback',
    block,
    'echo "reached the end of the script"',
  ].join('\n');
  return spawnSync('bash', ['-c', script], { encoding: 'utf8', timeout: 30_000 });
}

test('install.sh rollback: it switches, restarts, waits for "Subscribed" and exits with 0 when the service is connected', () => {
  const run = rollback({ healthy: true, previous: '/opt/mini-watch/releases/20261212-190340-d4364c5' });
  assert.equal(run.status, 0, run.stderr);
  const lines = run.stdout.split('\n');
  assert.equal(lines[0], 'switch_to /opt/mini-watch/releases/20261212-190340-d4364c5');
  assert.equal(lines[1], 'systemctl restart mini-watch');
  assert.match(run.stdout, /Back to the release 20261212-190340-d4364c5\. The service restarted\./);
  assert.match(lines.find((text) => text.startsWith('wait_healthy ')), /^wait_healthy \d{10,}$/, 'the wait starts from a time in seconds');
  assert.match(run.stdout, /The service is connected to the stream\./);
  assert.ok(!run.stdout.includes('reached the end'), 'the block ends with exit');
});

test('install.sh rollback: when the service does not connect it exits with 1, says why and does not switch again', () => {
  const run = rollback({ healthy: false, previous: '/opt/mini-watch/releases/20261212-190340-d4364c5' });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /The service did not connect in 120 seconds\. Log: sudo journalctl -u mini-watch -n 50/);
  assert.doesNotMatch(run.stdout, /The service is connected/);
  assert.equal(run.stdout.split('\n').filter((text) => text.startsWith('switch_to ')).length, 1, 'one switch only');
  assert.ok(!run.stdout.includes('reached the end'));
});

test('install.sh rollback: without a release before it changes nothing and exits with 1', () => {
  const run = rollback({ healthy: true, previous: '' });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /There is no release before 20261214-100000-bbbbbbb\./);
  assert.doesNotMatch(run.stdout, /switch_to|systemctl|wait_healthy/);
});

// Runs previous_release of install.sh on a real folder. The release names start with the date, so the order is by name.
function previousOf(names, current) {
  // realpathSync: on a Mac the temp folder is a link. readlink -f gives the real path, and find gives the path as written.
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'mini-watch-releases-')));
  try {
    const releases = join(dir, 'releases');
    mkdirSync(releases);
    for (const name of names) mkdirSync(join(releases, name));
    if (current) symlinkSync(join(releases, current), join(dir, 'current'));
    const source = read('deploy/install.sh');
    const script = [
      'set -euo pipefail',
      `RELEASES='${releases}'`,
      `CURRENT='${join(dir, 'current')}'`,
      source.match(/^current_release\(\) \{.*\}$/m)[0],
      source.match(/^previous_release\(\) \{\n[\s\S]*?^\}$/m)[0],
      'previous_release',
    ].join('\n');
    const run = spawnSync('bash', ['-c', script], { encoding: 'utf8', timeout: 30_000 });
    assert.equal(run.status, 0, run.stderr);
    return run.stdout.trim().split('/').pop();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('install.sh rollback: the release before the current one is the next older name', () => {
  const names = ['00000000-000000-before-releases', '20261201-100000-aaaaaaa', '20261212-190340-d4364c5', '20261214-100000-bbbbbbb'];
  assert.equal(previousOf(names, '20261214-100000-bbbbbbb'), '20261212-190340-d4364c5');
  assert.equal(previousOf(names, '20261212-190340-d4364c5'), '20261201-100000-aaaaaaa');
  assert.equal(previousOf(names, '20261201-100000-aaaaaaa'), '00000000-000000-before-releases');
});

test('install.sh rollback: the oldest release has no release before it', () => {
  const names = ['20261201-100000-aaaaaaa', '20261212-190340-d4364c5'];
  assert.equal(previousOf(names, '20261201-100000-aaaaaaa'), '');
  assert.equal(previousOf(['20261201-100000-aaaaaaa'], '20261201-100000-aaaaaaa'), '');
});

test('quick setup: both guides have the Cloud Shell link with the main branch and the one setup command', () => {
  for (const file of ['docs/en/00-quick-setup.md', 'docs/tr/00-hizli-kurulum.md']) {
    const text = read(file);
    assert.match(text, /shell\.cloud\.google\.com\/cloudshell\/editor\?cloudshell_git_repo=https:\/\/github\.com\/ahmetrende\/mini-bmw-cardata-notification&cloudshell_git_branch=main&show=terminal/);
    assert.match(text, /^bash deploy\/setup\.sh$/m);
    assert.doesNotMatch(text, /\b\d+ (minutes|dakika)\b.*(setup|kurulum)|Süre:|Time:/);
  }
  for (const file of ['README.md', 'README.tr.md']) assert.match(read(file), /00-(quick-setup|hizli-kurulum)\.md/);
});

test('guides: no page has a step number of the old 5 step setup or a setup time', () => {
  const files = ['README.md', 'README.tr.md', ...['en', 'tr'].flatMap((lang) => readdirSync(new URL(`docs/${lang}/`, root)).map((name) => `docs/${lang}/${name}`))];
  for (const file of files) {
    assert.doesNotMatch(read(file), /Step \d of 5|\d\. adım \/ 5|\[Step \d|\[\d\. adım|\*\*Time: |\*\*Süre: |5 adımda kurulum|Set up in 5 steps/, file);
  }
});

test('quick setup: both guides tell what the budget alert does', () => {
  assert.match(read('docs/en/00-quick-setup.md'), /Google sends you an e-mail when the cost comes near the limit\. The alert does not stop the cost\./);
  assert.match(read('docs/tr/00-hizli-kurulum.md'), /Maliyet sınıra yaklaşırsa Google sana e-posta atar\. Uyarı harcamayı durdurmaz\./);
});

test('quick setup: both guides tell that the script can ask for the billing account', () => {
  assert.match(read('docs/en/00-quick-setup.md'), /If you have more than one billing account, the script also asks which one to use\./);
  assert.match(read('docs/tr/00-hizli-kurulum.md'), /Birden fazla fatura hesabın varsa script hangisini kullanacağını da sorar\./);
});

test('quick setup: both guides tell the person to trust the repository in Cloud Shell', () => {
  assert.match(read('docs/en/00-quick-setup.md'), /Then Cloud Shell asks if you trust this repository\. Confirm that you trust it\./);
  assert.match(read('docs/tr/00-hizli-kurulum.md'), /Cloud Shell sonra bu depoya güvenip güvenmediğini sorar\. Güvendiğini onayla\./);
});

test('quick setup: both guides show the same images, and each image file is in docs/img', () => {
  const images = (file) => [...read(file).matchAll(/\]\(\.\.\/img\/([a-z0-9-]+\.png)\)/g)].map((m) => m[1]);
  const en = images('docs/en/00-quick-setup.md');
  assert.ok(en.length >= 3, 'the page has images');
  assert.deepEqual(images('docs/tr/00-hizli-kurulum.md'), en);
  const files = readdirSync(new URL('docs/img/', root));
  for (const name of en) assert.ok(files.includes(name), `docs/img/${name} is missing`);
});

test('portal guide: the backup list has the numbers of rows that its first paragraph gives, in both languages', () => {
  for (const [file, start, pattern, yes] of [
    ['docs/en/02-cardata-portal.md', '## Backup: the attribute list of the tested car', /The car sent (\d+) of them in one week\. The table shows these (\d+) attributes and (\d+) attributes that the author tested before and that the car did not send\./, 'yes'],
    ['docs/tr/02-cardata-portali.md', '## Yedek: test edilen aracın attribute listesi', /Araç bir haftada (\d+) tanesini yolladı\. Tablo bu (\d+) attribute'u ve daha önce denenip gelmeyen (\d+) attribute'u gösterir\./, 'evet'],
  ]) {
    const text = read(file);
    const section = text.slice(text.indexOf(start)).split('\n## ')[0];
    const rows = section.split('\n').filter((line) => line.startsWith('| `vehicle.'));
    const sent = rows.filter((line) => line.split(' | ').at(-1).startsWith(yes));
    const found = section.match(pattern);
    assert.ok(text.includes(`\n${start}\n`), `${file}: the section has the new title`);
    assert.ok(found, `${file}: the first paragraph gives the numbers`);
    assert.equal(sent.length, Number(found[1]), file);
    assert.equal(found[2], found[1], file);
    assert.equal(rows.length - sent.length, Number(found[3]), file);
  }
});

test('install.sh: when the setup script runs it, it prints no "Next step" line', async () => {
  const { spawnSync } = await import('node:child_process');
  const tail = read('deploy/install.sh').split('\necho "Install done."\n')[1];
  const run = (extra) => spawnSync('bash', ['-c', `NEW_CONFIG=1; DATA=/nonexistent\n${tail}`], { encoding: 'utf8', env: { ...process.env, ...extra } }).stdout;
  assert.match(run({ MINI_WATCH_FROM_SETUP: '' }), /Next step: sudo nano/);
  assert.doesNotMatch(run({ MINI_WATCH_FROM_SETUP: '1' }), /Next step/);
});
