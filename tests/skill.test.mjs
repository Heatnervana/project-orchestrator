// Checks the skill folder and the pages around it: valid header, no broken references, no leftovers.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SKILL = join(ROOT, 'project-orchestrator')
const read = (...p) => readFileSync(join(...p), 'utf8').replaceAll('\r\n', '\n')
const list = (dir, base = '') => readdirSync(join(dir, base), { withFileTypes: true }).flatMap((e) => {
  const p = base ? `${base}/${e.name}` : e.name
  return e.isDirectory() ? (e.name === '.git' ? [] : list(dir, p)) : [p]
})
const files = list(SKILL)

test('SKILL.md has a header every tool accepts', () => {
  const m = read(SKILL, 'SKILL.md').match(/^---\n([\s\S]+?)\n---\n/)
  assert.ok(m, 'no header')
  const head = Object.fromEntries(m[1].split('\n').map((l) => { const i = l.indexOf(': '); return [l.slice(0, i), l.slice(i + 2)] }))
  assert.deepEqual(Object.keys(head).filter((k) => !['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools'].includes(k)), [])
  assert.equal(head.name, 'project-orchestrator') // must match the folder name
  assert.ok(head.description.length > 100 && head.description.length <= 1024)
  assert.ok((head.compatibility ?? '').length <= 500)
  for (const v of Object.values(head)) assert.doesNotMatch(v, /: |[<>]| #/, 'needs quoting, or breaks some tools')
  assert.ok(read(SKILL, 'SKILL.md').split('\n').length < 500)
})
test('every file the skill mentions exists', () => {
  const missing = []
  for (const f of files.filter((f) => f.endsWith('.md'))) {
    for (const [, p] of read(SKILL, f).matchAll(/`((?:references|scripts|assets)\/[\w./-]+\.\w+)`/g)) {
      if (!files.includes(p)) missing.push(`${f}: ${p}`)
    }
  }
  assert.deepEqual(missing, [])
})
test('every guide is reachable from SKILL.md', () => {
  const guides = files.filter((f) => f.startsWith('references/')).map((f) => f.slice(11))
  const seen = new Set(), queue = ['SKILL.md']
  while (queue.length) {
    const text = read(SKILL, queue.pop())
    for (const g of guides) if (!seen.has(g) && text.includes(g)) { seen.add(g); queue.push(`references/${g}`) }
  }
  assert.deepEqual(guides.filter((g) => !seen.has(g)), [])
})
test('all scripts parse', () => {
  for (const f of files.filter((f) => f.endsWith('.mjs'))) {
    const r = spawnSync(process.execPath, ['--check', join(SKILL, f)], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
  }
})
test('no secrets or personal folders in the repo', () => {
  const bad = []
  for (const f of list(ROOT).filter((f) => !f.startsWith('tests/'))) {
    const text = read(ROOT, f)
    if (/C:[\\/]+Users[\\/]+(?!<you>)\w|\/(?:home|Users)\/[a-z]\w+\/|gh[pousr]_\w{30}|sk-ant-\w{10}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY/.test(text)) bad.push(f)
  }
  assert.deepEqual(bad, [])
})
test('the info page has no broken links inside it', () => {
  const html = read(ROOT, 'docs', 'index.html')
  for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes(`id="${id}"`), `#${id}`)
})
test('the README points only at files that exist', () => {
  for (const [, p] of read(ROOT, 'README.md').matchAll(/`((?:docs|tests|project-orchestrator)\/[\w./-]+)`/g)) assert.ok(existsSync(join(ROOT, p)), p)
})
