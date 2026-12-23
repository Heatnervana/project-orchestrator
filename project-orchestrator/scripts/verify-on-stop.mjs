#!/usr/bin/env node
// Claude Code Stop hook: sends Claude back if the project's tests fail.
// Usage in .claude/settings.json: node verify-on-stop.mjs "<test command>"
// Exit codes: 0 allow the stop, 2 send Claude back with the reason.
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const command = process.argv.slice(2).join(' ');
if (!command) { console.error('verify-on-stop: no test command given'); process.exit(1); }

let input = {};
try { input = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { /* run the check anyway */ }

// Already sent back once this turn: let it stop, so this can never loop.
if (input.stop_hook_active) process.exit(0);

const cwd = process.env.CLAUDE_PROJECT_DIR || process.cwd();

// Nothing changed since the last commit: nothing to verify.
const git = spawnSync('git', ['status', '--porcelain'], { cwd, encoding: 'utf8' });
if (git.status === 0 && !git.stdout.trim()) process.exit(0);

const run = spawnSync(command, { cwd, encoding: 'utf8', shell: true, timeout: 280_000, maxBuffer: 64 * 1024 * 1024 });
if (run.status === 0) process.exit(0);

const output = `${run.stdout || ''}${run.stderr || ''}`.trim().split('\n').slice(-40).join('\n');
const why = run.error ? run.error.message : `exit code ${run.status}`;
console.error(`"${command}" did not pass (${why}). Fix it, or tell the person plainly that it is failing and why.\n${output}`);
process.exit(2);
