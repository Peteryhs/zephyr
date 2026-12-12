/* Syntax-check every modular source file (sky/, recents/, src/, plugin.js),
   evaluate one frozen noon frame, enforce the Hermes import allowlist, and
   prove plugin.js is byte-identical to a fresh build from sources. */
import { readdir, readFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { ALLOWED_IMPORTS, assemblePlugin } from './build.mjs'

async function listJs(dir) {
  const out = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...await listJs(full))
    else if (entry.isFile() && entry.name.endsWith('.js')) out.push(full)
  }
  return out.sort()
}

for (const file of await listJs('sky')) {
  /* adapter.js is a fragment: its `return` only parses once inlined into the
     engine block, which the generated build check below covers */
  if (file.endsWith('/adapter.js') || file.endsWith('\\adapter.js')) continue
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' })
  if (result.status) { console.error(result.stderr); process.exit(result.status) }
}

for (const file of await listJs('recents')) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' })
  if (result.status) { console.error(result.stderr); process.exit(result.status) }
}

try {
  for (const file of await listJs('src')) {
    const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' })
    if (result.status) { console.error(result.stderr); process.exit(result.status) }
  }
} catch (err) {
  if (err?.code !== 'ENOENT') throw err
}

const pluginCheck = spawnSync(process.execPath, ['--check', 'plugin.js'], { encoding: 'utf8' })
if (pluginCheck.status) { console.error(pluginCheck.stderr); process.exit(pluginCheck.status) }

const { evaluate } = await import('../sky/engine.js')
const frame = evaluate({ hourly: false, hour: 12 }, Date.parse('2026-10-15T16:00:00Z'))
if (!frame.cols.flat().every(Number.isFinite)) throw new Error('Non-finite palette')

/* Enforce Hermes runtime import constraints on the shipped bundle. */
const onDisk = await readFile('plugin.js', 'utf8')
for (const m of onDisk.matchAll(/^\s*import(?:\s+[^'"]*?\s+from)?\s+['"]([^'"]+)['"]/gm)) {
  if (!ALLOWED_IMPORTS.has(m[1])) {
    throw new Error(`Disallowed static import in plugin.js: ${m[1]}`)
  }
}
if (/\brequire\s*\(/.test(onDisk) || /[^A-Za-z0-9_$]import\s*\(/.test(onDisk)) {
  throw new Error('Disallowed CommonJS require() or dynamic import() detected in plugin.js')
}

/* Generated-source staleness check for the complete build pipeline. */
const { output } = await assemblePlugin()
if (onDisk !== output) {
  throw new Error('plugin.js is stale relative to src/, sky/, or recents/: run `npm run build` and commit the result')
}

/* Compatibility checks for the standalone engine updaters too. */
spawnSync(process.execPath, ['scripts/build-sky.mjs'], { stdio: 'ignore' })
if (onDisk !== await readFile('plugin.js', 'utf8')) {
  throw new Error('plugin.js §6 sky block differs from scripts/build-sky.mjs')
}
spawnSync(process.execPath, ['scripts/build-recents.mjs'], { stdio: 'ignore' })
if (onDisk !== await readFile('plugin.js', 'utf8')) {
  throw new Error('plugin.js recents block differs from scripts/build-recents.mjs')
}

console.log('All src/sky/recents modules parse, imports satisfy Hermes allowlist, frozen sky frame evaluates, and plugin.js is up to date.')
