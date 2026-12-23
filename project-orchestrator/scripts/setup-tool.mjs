#!/usr/bin/env node
// Sets up the reviewer and the stop hook in a project, in the form each AI tool expects.
// Usage, from the project's root folder:
//   node setup-tool.mjs --tool <name> --test "<fast test command>"           shows the files, changes nothing
//   node setup-tool.mjs --tool <name> --test "<fast test command>" --write   creates them
// Never overwrites: a file that already exists is left alone and listed for you to merge by hand.
// Exit codes: 0 done, 1 wrong usage, 3 some files need merging by hand.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const skill = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(skill, p), 'utf8').replace(/\r\n/g, '\n');
const TOOLS = ['claude', 'codex', 'cursor', 'gemini', 'copilot', 'opencode', 'other'];

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1]; };
const tool = opt('--tool');
const test = opt('--test');
const fail = (m) => { console.error(`setup-tool: ${m}\nusage: node setup-tool.mjs --tool ${TOOLS.join('|')} --test "<command>" [--write]`); process.exit(1); };
if (!TOOLS.includes(tool)) fail(tool ? `unknown tool "${tool}"` : 'no --tool given');
if (!test || test.startsWith('--')) fail('no --test command given');
if (/["$`\\%!\r\n]/.test(test)) fail('the test command may not contain quotes, backslashes, line breaks or $ ` % !. Put it in a script (an npm script, say) and pass that');

const source = read('assets/reviewer.agent.md');
const [, head, body] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source);
const description = /^description: (.*)$/m.exec(head)[1];
const front = (lines) => `---\n${['name: reviewer', `description: ${description}`, ...lines].join('\n')}\n---\n${body}`;
const json = (o) => JSON.stringify(o, null, 2) + '\n';
const HOOK = 'scripts/verify-on-stop.mjs';
const run = (flag = '') => `node ${HOOK} ${flag}"${test}"`;

const perTool = {
  claude: {
    '.claude/agents/reviewer.md': source,
    '.claude/settings.json': json({ hooks: { Stop: [{ hooks: [{ type: 'command', command: 'node', timeout: 300, args: ['${CLAUDE_PROJECT_DIR}/' + HOOK, test] }] }] } }),
  },
  codex: {
    '.codex/agents/reviewer.toml': `name = "reviewer"\ndescription = ${JSON.stringify(description)}\ndeveloper_instructions = '''\nDo not edit files and do not run commands that change anything.\n${body.replace(/'''/g, '"""')}'''\n`,
    '.codex/hooks.json': json({ hooks: { Stop: [{ hooks: [{ type: 'command', command: run(), timeout: 300 }] }] } }),
  },
  cursor: {
    '.cursor/agents/reviewer.md': front(['readonly: true']),
    '.cursor/hooks.json': json({ version: 1, hooks: { stop: [{ command: run('--for=cursor '), timeout: 300, loop_limit: 1 }] } }),
  },
  gemini: {
    '.gemini/agents/reviewer.md': front(['tools:', '  - read_file', '  - grep_search']),
    '.gemini/settings.json': json({ context: { fileName: ['AGENTS.md', 'GEMINI.md'] }, hooks: { AfterAgent: [{ hooks: [{ name: 'verify-on-stop', type: 'command', command: run(), timeout: 300000 }] }] } }),
  },
  copilot: {
    '.github/agents/reviewer.agent.md': front(['tools: ["read", "search"]']),
    '.github/hooks/verify-on-stop.json': json({ version: 1, hooks: { agentStop: [{ type: 'command', bash: run('--for=copilot '), powershell: run('--for=copilot '), timeoutSec: 300 }] } }),
  },
  opencode: {
    '.opencode/agents/reviewer.md': `---\ndescription: ${description}\nmode: subagent\npermissions:\n  - action: edit\n    resource: "*"\n    effect: deny\n  - action: shell\n    resource: "*"\n    effect: deny\n---\n${body}`,
  },
  other: { 'docs/project/reviewer.md': body.trimStart() },
}[tool];

const files = { ...perTool, 'docs/project/file-rules.md': read('references/file-rules.md') };
const hasHook = !['opencode', 'other'].includes(tool);
if (hasHook) files[HOOK] = read(HOOK);

const write = args.includes('--write');
let merge = 0;
for (const [path, text] of Object.entries(files)) {
  const target = join(process.cwd(), path);
  if (existsSync(target)) {
    if (readFileSync(target, 'utf8').replace(/\r\n/g, '\n') === text) { console.log(`same      ${path}`); continue; }
    merge++;
    console.log(`MERGE     ${path} already exists and was not changed. Add this to it:`);
  } else if (write) {
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, text);
    console.log(`created   ${path}`);
    continue;
  } else console.log(`would add ${path}`);
  if (/\.json$/.test(path)) console.log(text.replace(/^/gm, '          ').trimEnd());
}

const notes = {
  claude: ['Start a new session so the reviewer is found.'],
  codex: ['Hooks run only after the person trusts them: type /hooks in Codex.', 'The reviewer is asked not to edit; Codex does not give it its own read-only sandbox. Check `git status` after a review.'],
  cursor: ['Cursor can also load hooks from .claude/. Keep the hook in one place.'],
  gemini: ['.gemini/settings.json also tells Gemini CLI to read AGENTS.md, which it does not do by itself.'],
  copilot: ['Copilot also reads hooks from .claude/settings.json. Keep the hook in one place.'],
  opencode: ['No stop hook is set up for this tool. Rely on the CI checks and run the tests before saying "done".'],
  other: ['No reviewer or stop hook format is known for this tool. Open a fresh session, give it docs/project/reviewer.md with the spec and the diff, and rely on the CI checks.'],
}[tool];
for (const n of notes) console.log(`note      ${n}`);
if (!write) console.log('Nothing was changed. Run again with --write to create the files.');
process.exit(merge ? 3 : 0);
