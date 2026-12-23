// Tests for setup-tool.mjs and the stop hook it adds. The hook is run with the exact command
// written into each tool's settings, using the input that tool's documentation describes.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const SETUP = join(dirname(fileURLToPath(import.meta.url)), '..', 'project-orchestrator', 'scripts', 'setup-tool.mjs')
const HOOK = join(dirname(SETUP), 'verify-on-stop.mjs')
const TMP = mkdtempSync(join(tmpdir(), 'po-setup-'))
after(() => rmSync(TMP, { recursive: true, force: true }))
const TEST_CMD = 'node check.mjs'
const OUT = {
  claude: ['.claude/agents/reviewer.md', '.claude/settings.json', (h) => h.Stop[0].hooks[0]],
  codex: ['.codex/agents/reviewer.toml', '.codex/hooks.json', (h) => h.Stop[0].hooks[0]],
  cursor: ['.cursor/agents/reviewer.md', '.cursor/hooks.json', (h) => h.stop[0]],
  gemini: ['.gemini/agents/reviewer.md', '.gemini/settings.json', (h) => h.AfterAgent[0].hooks[0]],
  copilot: ['.github/agents/reviewer.agent.md', '.github/hooks/verify-on-stop.json', (h) => h.agentStop[0]],
  opencode: ['.opencode/agents/reviewer.md'],
  other: ['docs/project/reviewer.md'],
}
let n = 0
function project() {
  const dir = join(TMP, `p${++n}`)
  mkdirSync(dir)
  const git = (...a) => assert.equal(spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...a], { cwd: dir }).status, 0)
  git('init', '-q')
  // Fails while a file called "broken" exists.
  writeFileSync(join(dir, 'check.mjs'), "import{existsSync}from'node:fs';if(existsSync('broken')){console.log('1 test failed');process.exit(1)}")
  git('add', '-A'); git('commit', '-qm', 'x')
  return dir
}
const setup = (cwd, ...a) => { const r = spawnSync(process.execPath, [SETUP, ...a], { cwd, encoding: 'utf8' }); return { code: r.status, out: r.stdout + r.stderr } }
const visible = (d) => readdirSync(d).filter((f) => f !== '.git').sort()

for (const [tool, [reviewer, hookFile, pick]] of Object.entries(OUT)) {
  test(`${tool}: shows first, writes on request, and is safe to repeat`, () => {
    const d = project(), before = visible(d), args = ['--tool', tool, '--test', TEST_CMD]
    let r = setup(d, ...args)
    assert.equal(r.code, 0, r.out); assert.match(r.out, /Nothing was changed/); assert.deepEqual(visible(d), before)
    r = setup(d, ...args, '--write')
    assert.equal(r.code, 0, r.out)
    assert.match(readFileSync(join(d, reviewer), 'utf8'), /You review one change/)
    assert.ok(existsSync(join(d, 'docs/project/file-rules.md')))
    r = setup(d, ...args, '--write')
    assert.equal(r.code, 0, r.out); assert.doesNotMatch(r.out, /created|MERGE/)
    assert.equal(existsSync(join(d, 'scripts/verify-on-stop.mjs')), !!hookFile)
  })
  if (!hookFile) continue
  test(`${tool}: the hook sends the AI back once while tests fail`, () => {
    const d = project()
    assert.equal(setup(d, '--tool', tool, '--test', TEST_CMD, '--write').code, 0)
    const entry = pick(JSON.parse(readFileSync(join(d, hookFile), 'utf8')).hooks)
    const env = { ...process.env }
    delete env.CLAUDE_PROJECT_DIR; delete env.GEMINI_PROJECT_DIR
    const fire = (input) => {
      const o = { cwd: d, encoding: 'utf8', input: JSON.stringify(input), env }
      if (entry.args) return spawnSync(entry.command, entry.args.map((a) => a.replace('${CLAUDE_PROJECT_DIR}', d)), { ...o, cwd: TMP, env: { ...env, CLAUDE_PROJECT_DIR: d } })
      if (entry.powershell && process.platform === 'win32') return spawnSync('powershell', ['-NoProfile', '-Command', entry.powershell], o)
      return spawnSync(entry.bash ?? entry.command, { ...o, shell: true })
    }
    const first = tool === 'cursor' ? { status: 'completed', loop_count: 0 } : { stop_hook_active: false }
    const again = tool === 'cursor' ? { status: 'completed', loop_count: 1 } : { stop_hook_active: true }
    const mayStop = (r) => { assert.equal(r.status, 0, r.stderr); assert.equal(r.stdout.trim(), '') }

    mayStop(fire(first))
    writeFileSync(join(d, 'broken'), 'x')
    const r = fire(first)
    if (tool === 'cursor') { assert.equal(r.status, 0); assert.match(JSON.parse(r.stdout).followup_message, /1 test failed/) }
    else if (tool === 'copilot') { const o = JSON.parse(r.stdout); assert.equal(r.status, 0); assert.equal(o.decision, 'block'); assert.match(o.reason, /1 test failed/) }
    else { assert.equal(r.status, 2); assert.match(r.stderr, /1 test failed/) }
    mayStop(fire(again))
    if (tool === 'cursor') mayStop(fire({ status: 'aborted', loop_count: 0 }))
  })
}

test('an existing settings file is never overwritten', () => {
  const d = project()
  mkdirSync(join(d, '.claude')); writeFileSync(join(d, '.claude/settings.json'), '{"mine":1}')
  const r = setup(d, '--tool', 'claude', '--test', TEST_CMD, '--write')
  assert.equal(r.code, 3); assert.match(r.out, /MERGE/)
  assert.equal(readFileSync(join(d, '.claude/settings.json'), 'utf8'), '{"mine":1}')
})
test('bad input is refused before anything is written', () => {
  const d = project(), before = visible(d)
  for (const a of [[], ['--tool', 'vim', '--test', 'x'], ['--tool', 'codex'], ['--tool', 'codex', '--test', 'a"; rm x'], ['--tool', 'codex', '--test', 'echo $(x)']]) assert.equal(setup(d, ...a, '--write').code, 1, a.join(' '))
  assert.deepEqual(visible(d), before)
})
test('hook: clean project skips, unreadable input still checks, unknown command sends back', () => {
  const d = project()
  const hook = (args, input = '{}') => spawnSync(process.execPath, [HOOK, ...args], { cwd: d, input, encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: d } }).status
  const failing = ['node -e "process.exit(3)"']
  assert.equal(hook(failing), 0)
  writeFileSync(join(d, 'new.txt'), 'x')
  assert.equal(hook(failing), 2)
  assert.equal(hook(failing, 'garbage'), 2)
  assert.equal(hook(['npm --version']), 0)
  assert.equal(hook(['no-such-cmd-xyz']), 2)
  assert.equal(hook([]), 1)
})
