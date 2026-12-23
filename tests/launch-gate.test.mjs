// Tests for check-launch-gate.mjs: a launch checklist passes only when every line is proven.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const SKILL = join(dirname(fileURLToPath(import.meta.url)), '..', 'project-orchestrator')
const TMP = mkdtempSync(join(tmpdir(), 'po-gate-'))
after(() => rmSync(TMP, { recursive: true, force: true }))

// The names come from the guide itself, so the guide and the script cannot drift apart.
const guide = readFileSync(join(SKILL, 'references', 'launch-gate.md'), 'utf8').replaceAll('\r\n', '\n')
const names = (heading) => guide.split('\n## ').find((s) => s.startsWith(heading)).split('\n')
  .filter((l) => l.startsWith('| ') && !l.startsWith('| Check')).map((l) => l.split('|')[1].trim())
const SMALL = names('Every project')
const STANDARD = [...SMALL, ...names('With accounts')]
const HEAVY = [...STANDARD, ...names('Extra for Heavy')]
const AI = names('Extra when')

const HEAD = '| Check | Status | Evidence |'
const table = (rows, head = HEAD) => `${head}\n|---|---|---|\n${rows.map((r) => `| ${r.join(' | ')} |`).join('\n')}\n`
const proven = (list) => list.map((n) => [n, 'Proven', 'ran it, 200 OK'])
function gate(rows, args, text = table(rows)) {
  const f = join(TMP, 'LAUNCH.md')
  writeFileSync(f, `# Launch\n\n${text}`)
  const r = spawnSync(process.execPath, [join(SKILL, 'scripts', 'check-launch-gate.mjs'), f, ...args], { encoding: 'utf8' })
  return { code: r.status, out: r.stdout + r.stderr }
}
const small = (rows, text) => gate(rows, ['--size', 'small'], text)
const withRow = (row) => { const rows = proven(SMALL); rows[1] = row; return small(rows) }

test('a fully proven checklist passes at every size', () => {
  assert.ok(SMALL.length && STANDARD.length > SMALL.length && HEAVY.length > STANDARD.length && AI.length)
  for (const [rows, args] of [[SMALL, ['--size', 'small']], [STANDARD, ['--size', 'standard']], [HEAVY, ['--size', 'heavy']], [[...STANDARD, ...AI], ['--size', 'standard', '--ai']]]) {
    const r = gate(proven(rows), args)
    assert.equal(r.code, 0, r.out)
  }
})
test('missing lines block', () => {
  assert.equal(gate(proven(SMALL), ['--size', 'standard']).code, 1)
  assert.equal(gate(proven(STANDARD), ['--size', 'standard', '--ai']).code, 1)
  const r = small(proven(SMALL.slice(1)))
  assert.equal(r.code, 1); assert.match(r.out, /missing from the file/)
})
for (const [why, status, evidence] of [['failed', 'Failed', 'x1'], ['not run', 'Not run', 'no time'], ['blank status', '', 'x1'], ['made-up status', 'Done', 'x1'], ['proven without evidence', 'Proven', ''], ['proven with TBD', 'Proven', 'TBD'], ['not needed without a reason', 'Not needed', '-'], ['accepted risk without a date', 'Risk accepted', 'owner said ok']]) {
  test(`blocks: ${why}`, () => assert.equal(withRow([SMALL[1], status, evidence]).code, 1))
}
test('allows a reason, a dated risk, bold text and an escaped pipe', () => {
  assert.equal(withRow([SMALL[1], 'Not needed', 'no forms']).code, 0)
  const risk = withRow([SMALL[1], 'Risk accepted', 'Jo, 2026-12-23'])
  assert.equal(risk.code, 0); assert.match(risk.out, /Jo/)
  assert.equal(withRow([`**${SMALL[1].toUpperCase()}**`, '**Proven**', '`ok` 200']).code, 0)
  assert.equal(withRow([SMALL[1], 'Proven', 'a \\| b passed']).code, 0)
})
test('tricks do not pass', () => {
  assert.equal(small([...proven(SMALL), [SMALL[0], 'Proven', 'x1']]).code, 1)
  assert.equal(small([], `<!--\n${table(proven(SMALL))}-->\n`).code, 2)
  assert.equal(small([], table(proven(SMALL), '| Check | Prove it by | Evidence |')).code, 2)
})
test('bad input is an error, not a pass', () => {
  assert.equal(gate(proven(SMALL), []).code, 2)
  assert.equal(gate(proven(SMALL), ['--size', 'toString']).code, 2)
  const r = spawnSync(process.execPath, [join(SKILL, 'scripts', 'check-launch-gate.mjs'), join(TMP, 'none.md'), '--size', 'small'])
  assert.equal(r.status, 2)
})
