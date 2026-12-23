// Tests for install.mjs. Every test uses a throwaway home folder. Run: node --test tests/installer.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const NAME = 'project-orchestrator'

function box(t) {
  const dir = mkdtempSync(join(tmpdir(), 'po-install-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const home = join(dir, 'home folder') // a space, as in "C:\Users\Jo Smith"
  mkdirSync(home)
  const env = { ...process.env, HOME: home, USERPROFILE: home }
  delete env.CLAUDE_CONFIG_DIR
  const at = (tool) => join(home, tool === 'claude' ? '.claude' : '.agents', 'skills', NAME)
  const run = (args, { from = ROOT, more = {} } = {}) => {
    const r = spawnSync(process.execPath, [join(from, 'install.mjs'), ...args], { encoding: 'utf8', input: '', env: { ...env, ...more } })
    return { code: r.status, out: r.stdout + r.stderr }
  }
  return { dir, home, at, run }
}
const ok = (r) => assert.equal(r.code, 0, r.out)
function files(dir, base = '') {
  return readdirSync(join(dir, base)).flatMap((f) => {
    const p = base ? `${base}/${f}` : f
    return statSync(join(dir, p)).isDirectory() ? files(dir, p) : [p]
  }).sort()
}
function same(a, b) {
  assert.deepEqual(files(a), files(b))
  for (const f of files(a)) assert.ok(readFileSync(join(a, f)).equals(readFileSync(join(b, f))), `${f} differs`)
}
// A separate copy of this repo's installer and skill, so a test can change the "new version".
function copyRepo(to) {
  mkdirSync(to, { recursive: true })
  for (const f of ['install.mjs', NAME]) cpSync(join(ROOT, f), join(to, f), { recursive: true })
  return to
}

for (const [tool, place] of [['claude', 'claude'], ['codex', 'agents'], ['cursor', 'agents'], ['gemini', 'agents'], ['antigravity', 'agents'], ['copilot', 'agents'], ['opencode', 'agents']]) {
  test(`installs every file for ${tool}, in the right folder only`, (t) => {
    const b = box(t)
    ok(b.run(['install', '--tool', tool]))
    same(join(ROOT, NAME), b.at(place))
    assert.ok(!existsSync(b.at(place === 'claude' ? 'agents' : 'claude')))
  })
}

test('with no command it asks which tool, by number or name', (t) => {
  for (const [answer, place] of [['2', 'agents'], ['Claude', 'claude']]) {
    const b = box(t)
    const pretend = join(b.dir, 'tty.cjs') // a person at a keyboard, as far as the installer can tell
    writeFileSync(pretend, 'process.stdin.isTTY = true')
    const r = spawnSync(process.execPath, ['--require', pretend, join(ROOT, 'install.mjs')], { encoding: 'utf8', input: answer + '\n', env: { ...process.env, HOME: b.home, USERPROFILE: b.home, CLAUDE_CONFIG_DIR: '' } })
    assert.equal(r.status, 0, r.stderr)
    same(join(ROOT, NAME), b.at(place))
  }
})

test('--tool all fills both folders, and one undo removes both', (t) => {
  const b = box(t)
  const r = b.run(['install', '--tool', 'all'])
  ok(r)
  assert.match(r.out, /twice/)
  assert.ok(existsSync(b.at('claude')) && existsSync(b.at('agents')))
  ok(b.run(['undo']))
  assert.ok(!existsSync(b.at('claude')) && !existsSync(b.at('agents')))
})

test('installing the same version again changes nothing and adds no undo step', (t) => {
  const b = box(t)
  ok(b.run(['install', '--tool', 'claude']))
  const r = b.run(['install', '--tool', 'claude'])
  ok(r)
  assert.match(r.out, /already up to date/i)
  ok(b.run(['undo']))
  assert.ok(!existsSync(b.at('claude')))
})

test('an existing copy is kept, comes back on undo, and never sits in the skills folder', (t) => {
  const b = box(t)
  mkdirSync(b.at('claude'), { recursive: true })
  writeFileSync(join(b.at('claude'), 'SKILL.md'), 'my own edits')
  writeFileSync(join(b.at('claude'), 'mine.txt'), 'keep me')
  ok(b.run(['install', '--tool', 'claude']))
  same(join(ROOT, NAME), b.at('claude'))
  assert.deepEqual(readdirSync(dirname(b.at('claude'))), [NAME])
  ok(b.run(['undo']))
  assert.deepEqual(files(b.at('claude')), ['SKILL.md', 'mine.txt'])
  assert.equal(readFileSync(join(b.at('claude'), 'SKILL.md'), 'utf8'), 'my own edits')
})

test('undo keeps edits made after the install', (t) => {
  const b = box(t)
  ok(b.run(['install', '--tool', 'claude']))
  writeFileSync(join(b.at('claude'), 'notes.txt'), 'written later')
  const r = b.run(['undo'])
  ok(r)
  const saved = files(join(b.home, '.project-orchestrator')).find((f) => f.endsWith('/notes.txt'))
  assert.ok(saved, 'the undone copy should be kept')
})

test('undo steps back one change at a time, then says there is nothing left', (t) => {
  const b = box(t)
  const repo = copyRepo(join(b.dir, 'repo'))
  const skill = join(repo, NAME, 'SKILL.md')
  const v1 = readFileSync(skill, 'utf8')
  ok(b.run(['install', '--tool', 'codex'], { from: repo }))
  for (const v of ['two', 'three']) { writeFileSync(skill, v1 + v); ok(b.run(['install', '--tool', 'codex'], { from: repo })) }
  const now = () => readFileSync(join(b.at('agents'), 'SKILL.md'), 'utf8')
  assert.equal(now(), v1 + 'three')
  ok(b.run(['undo'])); assert.equal(now(), v1 + 'two')
  ok(b.run(['undo'])); assert.equal(now(), v1)
  ok(b.run(['undo'])); assert.ok(!existsSync(b.at('agents')))
  const r = b.run(['undo'])
  assert.equal(r.code, 1)
  assert.match(r.out, /nothing to undo/i)
})

test('other skills are never touched', (t) => {
  const b = box(t)
  const other = join(dirname(b.at('claude')), 'other-skill')
  mkdirSync(other, { recursive: true })
  writeFileSync(join(other, 'SKILL.md'), 'other')
  ok(b.run(['install', '--tool', 'claude'])); ok(b.run(['undo']))
  assert.equal(readFileSync(join(other, 'SKILL.md'), 'utf8'), 'other')
})

test('a linked skill folder is left alone', (t) => {
  const b = box(t)
  const real = join(b.dir, 'my-work')
  mkdirSync(real); writeFileSync(join(real, 'SKILL.md'), 'linked')
  mkdirSync(dirname(b.at('claude')), { recursive: true })
  symlinkSync(real, b.at('claude'), 'junction')
  const r = b.run(['install', '--tool', 'claude'])
  assert.equal(r.code, 1)
  assert.match(r.out, /link/)
  assert.deepEqual(files(real), ['SKILL.md'])
  assert.equal(readFileSync(join(real, 'SKILL.md'), 'utf8'), 'linked')
})

test('CLAUDE_CONFIG_DIR is used when it is set', (t) => {
  const b = box(t)
  const cfg = join(b.dir, 'cfg')
  ok(b.run(['install', '--tool', 'claude'], { more: { CLAUDE_CONFIG_DIR: cfg } }))
  same(join(ROOT, NAME), join(cfg, 'skills', NAME))
  assert.ok(!existsSync(b.at('claude')))
})

test('bad commands explain themselves and change nothing', (t) => {
  const b = box(t)
  for (const a of [['install', '--tool', 'vim'], ['install', '--tool'], ['install'], [], ['remove-everything'], ['undo', '--tool', 'claude'], ['install', '--tool', 'claude', '--force']]) {
    const r = b.run(a)
    assert.equal(r.code, 1, a.join(' '))
    assert.match(r.out, /node .*install\.mjs/, a.join(' '))
  }
  assert.deepEqual(readdirSync(b.home), [])
})

test('a damaged history file stops the installer before it changes anything', (t) => {
  const b = box(t)
  ok(b.run(['install', '--tool', 'claude']))
  writeFileSync(join(b.home, '.project-orchestrator', 'history.json'), '{broken')
  for (const a of [['undo'], ['install', '--tool', 'codex']]) {
    const r = b.run(a)
    assert.equal(r.code, 1)
    assert.match(r.out, /history\.json/)
  }
  assert.ok(existsSync(b.at('claude')) && !existsSync(b.at('agents')))
})

// update, against a real Git remote on this computer
function gitWorld(b) {
  const g = (cwd, ...a) => {
    const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...a], { cwd, encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr); return r.stdout.trim()
  }
  const src = copyRepo(join(b.dir, 'src'))
  g(src, 'init', '-q', '-b', 'main'); g(src, 'add', '-A'); g(src, 'commit', '-qm', 'one')
  const clone = join(b.dir, 'clone')
  g(b.dir, 'clone', '-q', src, clone)
  const release = (text) => { writeFileSync(join(src, NAME, 'NEW.md'), text); g(src, 'add', '-A'); g(src, 'commit', '-qm', text) }
  return { g, src, clone, release }
}

test('update downloads the new version, only where it was installed, and undo goes back', (t) => {
  const b = box(t), w = gitWorld(b)
  ok(b.run(['install', '--tool', 'codex'], { from: w.clone }))
  w.release('version two')
  const r = b.run(['update'], { from: w.clone })
  ok(r)
  assert.equal(readFileSync(join(b.at('agents'), 'NEW.md'), 'utf8'), 'version two')
  assert.ok(!existsSync(b.at('claude')))
  const again = b.run(['update'], { from: w.clone })
  ok(again); assert.match(again.out, /already up to date/i)
  ok(b.run(['undo'], { from: w.clone }))
  assert.ok(existsSync(join(b.at('agents'), 'SKILL.md')) && !existsSync(join(b.at('agents'), 'NEW.md')))
})

test('update runs the new installer, not the old one', (t) => {
  const b = box(t), w = gitWorld(b)
  ok(b.run(['install', '--tool', 'claude'], { from: w.clone }))
  const f = join(w.src, 'install.mjs')
  writeFileSync(f, readFileSync(f, 'utf8') + "\nconsole.log('NEW-INSTALLER-RAN')\n")
  w.release('two')
  assert.match(b.run(['update'], { from: w.clone }).out, /NEW-INSTALLER-RAN/)
})

test('update also works for a copy that was installed by hand', (t) => {
  const b = box(t), w = gitWorld(b)
  cpSync(join(ROOT, NAME), b.at('claude'), { recursive: true })
  w.release('two')
  ok(b.run(['update'], { from: w.clone }))
  assert.ok(existsSync(join(b.at('claude'), 'NEW.md')))
})

test('a failed download changes nothing', (t) => {
  const b = box(t), w = gitWorld(b)
  ok(b.run(['install', '--tool', 'claude'], { from: w.clone }))
  rmSync(join(w.src, '.git'), { recursive: true, force: true })
  const r = b.run(['update'], { from: w.clone })
  assert.equal(r.code, 1)
  same(join(ROOT, NAME), b.at('claude'))
})

test('update without an install, or from a ZIP, says what to do', (t) => {
  const b = box(t), w = gitWorld(b)
  const none = b.run(['update'], { from: w.clone })
  assert.equal(none.code, 1); assert.match(none.out, /not installed/i)
  const zip = copyRepo(join(b.dir, 'zip'))
  ok(b.run(['install', '--tool', 'claude'], { from: zip }))
  const r = b.run(['update'], { from: zip })
  assert.equal(r.code, 1); assert.match(r.out, /git clone/)
})
