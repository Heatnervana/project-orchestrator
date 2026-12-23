#!/usr/bin/env node
// Blocks a launch while any check is missing, failed, not run or without evidence.
// Usage: node check-launch-gate.mjs docs/project/LAUNCH.md --size small|standard|heavy [--ai]
// Exit codes: 0 ready, 1 not ready, 2 could not read the gate.
// It checks that evidence is written down, not that it is true. A person reads it.
import { readFileSync } from 'node:fs';

const SMALL = ['No secrets in the browser', 'No secrets in git history', 'HTTPS and security headers', 'Main journey works', 'Forms are safe', 'Dependencies', 'Rollback works', 'Someone hears about failures'];
const STANDARD = [...SMALL, 'Real auth provider', 'Users are separated', 'RLS on, or its absence recorded', 'Rate limiting', 'Input checked on the server', 'User content cannot run code', 'File uploads are safe', 'Outside links are fetched safely', 'Cross-site requests are refused', 'Admin accounts are protected', 'Security events are logged', 'Errors fail closed', 'Failed requests save nothing', 'Caching is right', 'Heavy work is queued', 'CI blocks bad code', 'Whole app reviewed together', 'Load test', 'Security audit', 'Backup restores', 'Debug off'];
const HEAVY = [...STANDARD, 'Payments', 'Card data', 'Personal data', 'Threat model', 'Second security audit', 'Staged rollout'];
const AI = ['Hidden instructions do no harm', 'AI output is not trusted', 'AI acts only as the user', 'AI spending is capped'];
const REQUIRED = { small: SMALL, standard: STANDARD, heavy: HEAVY };

const stop = (message) => { console.error(message); process.exit(2); };
const args = process.argv.slice(2);
const at = args.indexOf('--size');
const size = at >= 0 ? args[at + 1] : undefined;
const file = args.find((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1));
if (!file || !Object.hasOwn(REQUIRED, size ?? '')) stop('Usage: node check-launch-gate.mjs <LAUNCH.md> --size small|standard|heavy [--ai]');
const required = [...REQUIRED[size], ...(args.includes('--ai') ? AI : [])];

let text;
try { text = readFileSync(file, 'utf8'); } catch (error) { stop(`Could not read ${file}: ${error.message}`); }
text = text.replace(/<!--[\s\S]*?-->/g, '');

const clean = (s) => s.replace(/[*`_]/g, '').replace(/\s+/g, ' ').trim();
const key = (s) => clean(s).toLowerCase();
const cells = (line) => line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim());

const rows = [];
let columns = null;
for (const line of text.split(/\r?\n/)) {
  if (!line.trim().startsWith('|')) { columns = null; continue; }
  const row = cells(line);
  if (row.every((c) => /^:?-+:?$/.test(c))) continue;
  if (!columns) {
    const names = row.map(key);
    columns = { check: names.indexOf('check'), status: names.indexOf('status'), evidence: names.indexOf('evidence') };
    continue;
  }
  if (columns.check < 0 || columns.status < 0) continue;
  rows.push({ check: clean(row[columns.check] ?? ''), status: key(row[columns.status] ?? ''), evidence: clean(row[columns.evidence] ?? '') });
}
if (!rows.length) stop(`No table with "Check" and "Status" columns in ${file}`);

const problems = [];
const seen = new Map();
for (const { check, status, evidence } of rows) {
  seen.set(key(check), (seen.get(key(check)) ?? 0) + 1);
  const empty = !/[a-z0-9]/i.test(evidence) || /^(tbd|todo|n\/?a|none|pending)\.?$/i.test(evidence);
  if (status === 'proven') { if (empty) problems.push(`${check}: marked Proven without evidence`); }
  else if (status === 'not needed') { if (empty) problems.push(`${check}: marked Not needed without a reason`); }
  else if (status === 'risk accepted') { if (!/\b\d{4}-\d{2}-\d{2}\b/.test(evidence)) problems.push(`${check}: Risk accepted needs who and a date (YYYY-MM-DD)`); }
  else problems.push(`${check}: ${status || 'no status'}`);
}
for (const name of required) if (!seen.has(key(name))) problems.push(`${name}: missing from the file`);
for (const [name, count] of seen) if (count > 1) problems.push(`${name}: listed ${count} times`);

if (problems.length) {
  console.log(`Not ready: ${problems.length} to settle`);
  for (const p of problems) console.log(`  - ${p}`);
  process.exit(1);
}
const accepted = rows.filter((r) => r.status === 'risk accepted');
console.log(`Ready: ${rows.length} checks settled.`);
for (const r of accepted) console.log(`  Risk accepted: ${r.check} (${r.evidence})`);
