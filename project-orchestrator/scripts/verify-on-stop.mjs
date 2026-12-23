#!/usr/bin/env node
// "Stop" hook: sends the AI back once if the project's tests fail.
// Usage: node verify-on-stop.mjs [--for=cursor|copilot] "<test command>"
// Claude Code, Codex, Gemini CLI: exit 0 allows the stop, exit 2 sends it back with the reason.
// Cursor and Copilot read JSON on stdout instead, so tell the script which one it is with --for.
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const tool = args[0]?.startsWith('--for=') ? args.shift().slice(6) : '';
if (tool && !['cursor', 'copilot'].includes(tool)) { console.error(`verify-on-stop: unknown --for=${tool}`); process.exit(1); }
const command = args.join(' ');
if (!command) { console.error('verify-on-stop: no test command given'); process.exit(1); }

let input = {};
try { input = JSON.parse(readFileSync(0, 'utf8').replace(/^\uFEFF/, '') || '{}') || {}; } catch { /* run the check anyway */ }

// Already sent back once this turn, or the person stopped it: let it stop, so this can never loop.
if (input.stop_hook_active || input.loop_count > 0) process.exit(0);
if (input.status === 'aborted' || input.status === 'error') process.exit(0);

const cwd = process.env.CLAUDE_PROJECT_DIR || process.env.GEMINI_PROJECT_DIR || process.cwd();

// Nothing changed since the last commit: nothing to verify.
const git = spawnSync('git', ['status', '--porcelain'], { cwd, encoding: 'utf8' });
if (git.status === 0 && !git.stdout.trim()) process.exit(0);

const run = spawnSync(command, { cwd, encoding: 'utf8', shell: true, timeout: 280_000, maxBuffer: 64 * 1024 * 1024 });
if (run.status === 0) process.exit(0);

const output = `${run.stdout || ''}${run.stderr || ''}`.trim().split('\n').slice(-40).join('\n');
const why = run.error ? run.error.message : `exit code ${run.status}`;
const reason = `"${command}" did not pass (${why}). Fix it, or tell the person plainly that it is failing and why.\n${output}`;
if (tool === 'cursor') { console.log(JSON.stringify({ followup_message: reason })); process.exit(0); }
if (tool === 'copilot') { console.log(JSON.stringify({ decision: 'block', reason })); process.exit(0); }
console.error(reason);
process.exit(2);
