#!/usr/bin/env node
// Finds secret keys in files that will be sent to the browser.
// Usage: node scan-client-secrets.mjs <build folder>
// Exit codes: 0 nothing found, 1 possible secrets, 2 could not scan.
// Values are masked. A clean result covers known key formats only.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const root = process.argv[2];
if (!root) {
  console.error('Usage: node scan-client-secrets.mjs <build folder>');
  process.exit(2);
}

const TEXT = new Set(['.js', '.mjs', '.cjs', '.html', '.htm', '.css', '.json', '.map', '.txt', '.xml', '.svg', '.webmanifest']);
const RULES = [
  ['Clerk or Stripe secret key', /\b[sr]k_(?:live|test)_[A-Za-z0-9]{16,}/g],
  ['Supabase secret key', /\bsb_secret_[A-Za-z0-9_-]{16,}/g],
  ['Webhook signing secret', /\bwhsec_[A-Za-z0-9+/=]{16,}/g],
  ['Anthropic key', /\bsk-ant-[A-Za-z0-9_-]{20,}/g],
  ['OpenAI-style key', /\bsk-(?!ant-)(?:proj-|svcacct-)?[A-Za-z0-9_-]{32,}/g],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/g],
  ['GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,})/g],
  ['Slack token', /\bxox[abprs]-[A-Za-z0-9-]{20,}/g],
  ['SendGrid key', /\bSG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}/g],
  ['Private key', /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/g],
  ['Database URL with password', /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|rediss?):\/\/[^\s:@/"'`]*:[^\s@/"'`]+@/g],
];
const JWT = /\beyJ[A-Za-z0-9_-]{10,}\.(eyJ[A-Za-z0-9_-]{10,})\.[A-Za-z0-9_-]{10,}/g;

const mask = (s) => (s.startsWith('-----') ? s : `${s.slice(0, 8)}...(${s.length} characters)`);

function* walk(path) {
  if (statSync(path).isFile()) { yield path; return; }
  for (const entry of readdirSync(path, { withFileTypes: true })) {
    const full = join(path, entry.name);
    if (entry.isDirectory()) { if (entry.name !== 'node_modules' && entry.name !== '.git') yield* walk(full); }
    else if (entry.isFile()) yield full;
  }
}

const findings = [];
let scanned = 0;
try {
  for (const file of walk(root)) {
    const name = file.split(/[\\/]/).pop();
    if (/^\.env(\.|$)/.test(name) && !/example|sample/.test(name)) {
      findings.push([file, 0, 'Environment file in public folder', name]);
    }
    if (!TEXT.has(extname(file).toLowerCase()) && !name.startsWith('.env')) continue;
    const text = readFileSync(file, 'utf8');
    scanned++;
    const lineOf = (i) => text.slice(0, i).split('\n').length;
    for (const [label, pattern] of RULES) {
      for (const m of text.matchAll(pattern)) findings.push([file, lineOf(m.index), label, mask(m[0])]);
    }
    for (const m of text.matchAll(JWT)) {
      try {
        const claims = JSON.parse(Buffer.from(m[1], 'base64url').toString('utf8'));
        if (claims.role === 'service_role') findings.push([file, lineOf(m.index), 'Supabase service_role key', mask(m[0])]);
      } catch { /* not a readable token */ }
    }
  }
} catch (error) {
  console.error(`Could not scan ${root}: ${error.message}`);
  process.exit(2);
}

if (scanned === 0) {
  console.error(`No browser files found in ${root}. Is this the build folder?`);
  process.exit(2);
}
if (findings.length) {
  console.log(`Possible secrets: ${findings.length}`);
  for (const [file, line, label, value] of findings) console.log(`  ${file}:${line}  ${label}  ${value}`);
  console.log('Rotate each real key, then move its use to the server.');
  process.exit(1);
}
console.log(`No known secret formats found in ${scanned} files.`);
