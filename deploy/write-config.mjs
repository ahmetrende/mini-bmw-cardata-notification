#!/usr/bin/env node
// Sets client_id, ntfy_topic, language and timezone in config.json. deploy/setup.sh runs it on the server.
// It keeps the other keys. It prints no value.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [clientId, topic, language, timezone = ''] = process.argv.slice(2);
const stop = (text) => {
  console.error(text);
  process.exit(1);
};
if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clientId ?? '')) stop('The Client ID is not valid.');
if (!/^[A-Za-z0-9_-]{16,64}$/.test(topic ?? '')) stop('The topic name is not valid.');
if (language !== 'tr' && language !== 'en') stop('The language must be tr or en.');
if (timezone !== '' && !/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$/.test(timezone)) stop('The time zone is not valid.');

const file = join(process.env.MINI_WATCH_DATA || '/var/lib/mini-watch', 'config.json');
const config = JSON.parse(readFileSync(file, 'utf8'));
Object.assign(config, { client_id: clientId, ntfy_topic: topic, language, timezone });
writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`); // an existing file keeps its owner and mode
console.log('config.json updated.');
