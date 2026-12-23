#!/usr/bin/env node
// Installs, updates and undoes the project-orchestrator skill. Needs Node 18+. No packages.
//   node install.mjs                       asks which AI tool you use
//   node install.mjs install --tool codex  claude, codex, cursor, gemini, antigravity, copilot, opencode or all
//   node install.mjs update                downloads the newest version and installs it where you have it now
//   node install.mjs undo                  puts back what was there before the last install or update
// Nothing is deleted: replaced copies are kept in ~/.project-orchestrator/backups.
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { spawnSync } from 'node:child_process'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'

const SELF = fileURLToPath(import.meta.url)
const ROOT = dirname(SELF)
const NAME = 'project-orchestrator'
const SOURCE = join(ROOT, NAME)
const STORE = join(homedir(), '.project-orchestrator')
const HISTORY = join(STORE, 'history.json')
const PLACES = {
  claude: join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'skills', NAME),
  agents: join(homedir(), '.agents', 'skills', NAME),
}
const TOOLS = { claude: ['claude'], codex: ['agents'], cursor: ['agents'], gemini: ['agents'], antigravity: ['agents'], copilot: ['agents'], opencode: ['agents'], all: ['claude', 'agents'] }
const here = relative(process.cwd(), SELF).replaceAll('\\', '/')
const cmd = `node ${here.includes(' ') ? `"${here}"` : here}`
const HELP = `Use one of these:
  ${cmd} install --tool <${Object.keys(TOOLS).join('|')}>
  ${cmd} update
  ${cmd} undo`

class Stop extends Error {}
const stop = (m) => { throw new Stop(m) }
const info = (p) => lstatSync(p, { throwIfNoEntry: false })

function listFiles(dir, base = '') {
  return readdirSync(join(dir, base), { withFileTypes: true }).flatMap((e) => {
    const p = base ? `${base}/${e.name}` : e.name
    return e.isDirectory() ? listFiles(dir, p) : [p]
  })
}
function sameFiles(a, b) {
  const x = listFiles(a).sort(), y = listFiles(b).sort()
  return x.join('\n') === y.join('\n') && x.every((f) => readFileSync(join(a, f)).equals(readFileSync(join(b, f))))
}
// A rename is all or nothing. Across two drives it is not possible, so copy first, then clear the original.
function move(from, to) {
  mkdirSync(dirname(to), { recursive: true })
  try { renameSync(from, to) } catch (e) {
    if (e.code !== 'EXDEV') throw e
    cpSync(from, to, { recursive: true })
    rmSync(from, { recursive: true })
  }
}
function readHistory() {
  if (!existsSync(HISTORY)) return []
  try {
    const h = JSON.parse(readFileSync(HISTORY, 'utf8'))
    if (Array.isArray(h) && h.every((s) => Array.isArray(s.changes))) return h
  } catch { /* reported below */ }
  return stop(`The undo history is damaged, so nothing was changed: ${HISTORY}\nYour earlier copies are safe in ${join(STORE, 'backups')}. Rename history.json to start a new history.`)
}
function writeHistory(h) {
  mkdirSync(STORE, { recursive: true })
  writeFileSync(HISTORY + '.new', JSON.stringify(h, null, 2) + '\n')
  renameSync(HISTORY + '.new', HISTORY)
}
function keepAs(label) {
  const base = join(STORE, 'backups', `${new Date().toISOString().replace(/[:.]/g, '-')}-${label}`)
  let p = base
  for (let i = 2; existsSync(p); i++) p = `${base}-${i}`
  return p
}
function checkFolder(target) {
  const i = info(target)
  if (i?.isSymbolicLink()) stop(`${target} is a link to another folder, so it was left alone. Remove the link first if you want a normal install.`)
  if (i && !i.isDirectory()) stop(`${target} is a file, not a folder, so it was left alone.`)
  return !!i
}

function install(places) {
  if (!existsSync(join(SOURCE, 'SKILL.md'))) stop(`The skill is missing from ${ROOT}. Download the whole repo again.`)
  const history = readHistory()
  const todo = places.map((place) => ({ place, target: PLACES[place], existed: checkFolder(PLACES[place]) }))
  const step = { when: new Date().toISOString(), changes: [] }
  for (const { place, target, existed } of todo) {
    if (existed && sameFiles(SOURCE, target)) { console.log(`Already up to date: ${target}`); continue }
    const staged = join(STORE, `new-${process.pid}-${place}`)
    const backup = existed ? keepAs(place) : null
    try {
      cpSync(SOURCE, staged, { recursive: true })
      if (backup) move(target, backup)
      try { move(staged, target) } catch (e) {
        if (backup) move(backup, target)
        throw e
      }
    } finally { rmSync(staged, { recursive: true, force: true }) }
    step.changes.push({ target, backup })
    writeHistory([...history, step])
    console.log(`${existed ? 'Updated' : 'Installed'}: ${target}`)
    if (backup) console.log(`  The copy it replaced is kept in ${backup}`)
  }
  if (Object.values(PLACES).every((p) => info(p))) console.log('Note: it is now in both skills folders. Cursor and OpenCode read both, so they may list it twice.')
  if (step.changes.length) console.log(`\nStart a new session in your AI tool so it finds the skill.\nTo go back: ${cmd} undo`)
}

function undo() {
  const history = readHistory()
  const step = history.at(-1)
  if (!step) stop('There is nothing to undo.')
  while (step.changes.length) {
    const { target, backup } = step.changes.at(-1)
    if (backup && !existsSync(backup)) stop(`The earlier copy is gone, so nothing was changed: ${backup}`)
    const exists = checkFolder(target)
    const kept = exists ? keepAs('undone') : null
    if (kept) move(target, kept)
    try { if (backup) move(backup, target) } catch (e) {
      if (kept) move(kept, target)
      throw e
    }
    step.changes.pop()
    writeHistory(step.changes.length ? history : history.slice(0, -1))
    console.log(backup ? `Put back the earlier copy: ${target}` : `Removed: ${target}`)
    if (kept) console.log(`  The undone copy is kept in ${kept}`)
  }
}

const installed = () => Object.keys(PLACES).filter((p) => info(PLACES[p]))

function update() {
  if (!installed().length) stop(`The skill is not installed yet.\n${HELP}`)
  if (!existsSync(join(ROOT, '.git'))) stop('This folder was not downloaded with "git clone", so it cannot update itself. Download the repo again, then run its install command.')
  console.log('Looking for a newer version...')
  const r = spawnSync('git', ['pull', '--ff-only', '--quiet'], { cwd: ROOT, stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } })
  if (r.error) stop('Git was not found, so nothing was changed. Install Git, then try again.')
  if (r.status !== 0) stop('The download failed, so your installed skill was not changed. The reason is above.')
  // The download may have changed this file too, so hand over to the new one.
  process.exitCode = spawnSync(process.execPath, [SELF, 'refresh'], { stdio: 'inherit' }).status ?? 1
}

async function main([command, ...rest]) {
  if (!command && process.stdin.isTTY) {
    const names = Object.keys(TOOLS)
    console.log(`Which AI tool do you use?\n${names.map((n, i) => `  ${i + 1}. ${n}`).join('\n')}`)
    const rl = createInterface({ input: process.stdin, output: process.stdout })
    const a = (await rl.question('Number or name: ')).trim().toLowerCase()
    rl.close()
    command = 'install'
    rest = ['--tool', names[a - 1] ?? a]
  }
  if (command === 'install' && rest.length === 2 && rest[0] === '--tool' && Object.hasOwn(TOOLS, rest[1])) return install(TOOLS[rest[1]])
  if (command === 'refresh' && !rest.length) return install(installed()) // used by update
  if (command === 'update' && !rest.length) return update()
  if (command === 'undo' && !rest.length) return undo()
  if (command === '--help' || command === '-h') return console.log(HELP)
  stop(HELP)
}

main(process.argv.slice(2)).catch((e) => {
  if (e instanceof Stop) console.error(e.message)
  else if (['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) console.error(`Could not change ${e.path ?? 'a folder'}. Close your AI tools and any window that has it open, then try again.\n(${e.message})`)
  else console.error(e)
  process.exitCode = 1
})
