#!/usr/bin/env node
// Replays saved car messages through the notification logic with a virtual clock.
// It sends nothing. It prints the notifications that the program would send.
// Use it before you restart a running server, or to check a change of the logic.
//
//   node tools/replay.mjs messages.jsonl [config.json] [--hours 24]
// On the server the file is /var/lib/mini-watch/messages.jsonl. Copy it to another computer first.
// If messages.jsonl.1 (the older history file) is next to it, the tool reads it too.
import { existsSync, readFileSync } from 'node:fs';
import { CHECK_EVERY_S, DEFAULT_CONFIG, Fleet, formatTime, vinOf } from '../mini_watch.mjs';

const args = process.argv.slice(2);
const hoursFlag = args.indexOf('--hours');
const hours = hoursFlag >= 0 ? Number(args.splice(hoursFlag, 2)[1]) : 24;
const [messagesFile, configFile] = args;
if (!messagesFile) {
  console.error('Usage: node tools/replay.mjs <messages.jsonl> [config.json] [--hours 24]');
  process.exit(2);
}

const fileConfig = configFile ? JSON.parse(readFileSync(configFile, 'utf8')) : {};
// An empty topic and empty Pushover keys: print, do not send. The service is "ntfy" for each notify_service:
// with "both" each notification would print twice, and with "off" it would not print.
// location_lookup is off: a replay sends no request to OpenStreetMap. Place names come only from "places".
const cfg = { ...DEFAULT_CONFIG, ...fileConfig, notify_service: 'ntfy', ntfy_topic: '', pushover_token: '', pushover_user: '', location_lookup: false };
const end = Date.now() / 1000;
const start = end - hours * 3600;

const messages = [`${messagesFile}.1`, messagesFile]
  .filter(existsSync)
  .flatMap((file) => readFileSync(file, 'utf8').split('\n'))
  .map((line) => {
    try {
      const msg = JSON.parse(line);
      const payload = JSON.parse(msg.payload);
      return { t: msg.t, vin: vinOf(payload), data: payload.data ?? {} };
    } catch {
      return null;
    }
  })
  .filter((msg) => msg && msg.t >= start)
  .sort((a, b) => a.t - b.t);

let clock = start;
const fleet = new Fleet(cfg, { clock: () => clock });
const realLog = console.log;
let count = 0;
// Notification lines start with "[ntfy off]". Other log lines show with "(log)" and do not count.
console.log = (...parts) => {
  const text = parts.slice(1).join(' ');
  const notification = text.startsWith('[ntfy off] ');
  if (notification) count += 1;
  realLog(formatTime(clock, cfg, end), notification ? text.slice('[ntfy off] '.length) : `(log) ${text}`);
};

let next = 0;
for (clock = start; clock <= end; clock += CHECK_EVERY_S) {
  while (next < messages.length && messages[next].t <= clock) {
    fleet.onMessage(messages[next].vin, messages[next].data, messages[next].t);
    next += 1;
  }
  await fleet.check();
}
console.log = realLog;
console.log(`Replayed ${messages.length} messages of the last ${hours} hours (${fleet.watchers.size} car). Notifications: ${count}.`);
