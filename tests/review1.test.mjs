// Regressions for the code-review fixes. Functional where the code can be cut out cleanly,
// structural where it lives inside the big register() closure.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const src = readFileSync(new URL('../plugin.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const cut = (from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a); assert.ok(a >= 0 && b > a, `${from} not found`); return src.slice(a, b) }

test('hexRgb is never handed an [r, g, b] triple (it parsed "213,19" into 33, 3, 25)', () => {
  assert.equal(/hexRgb\(GB\./.test(src), false)
  const body = cut('const hexTriple = hex =>', 'const picUrl')
  const { hexTriple } = new Function(`${body}; return { hexTriple }`)()
  assert.equal(hexTriple('#d5c4a1'), '213, 196, 161')
})
test('getSolar only trusts finite, ordered live sun times', () => {
  const body = cut('const getSolar = ', '\n}\n') + '\n}'
  const make = live => new Function('liveSolar', 'getApproxCoords', 'calcSolarTimes', `${body}; return getSolar`)(live, () => [0, 0], () => 'calc')
  assert.equal(make({ rise: NaN, set: 18 })(), 'calc')
  assert.equal(make({ rise: 19, set: 6 })(), 'calc')
  const ok = { rise: 6, set: 19 }
  assert.equal(make(ok)(), ok)
})
test('a fetched sunrise that does not parse is dropped before it is stored', () => {
  assert.match(src, /if \(!\(Number\.isFinite\(rise\) && Number\.isFinite\(set\) && rise < set\)\) return\r?\n\s+if \(signal\?\.aborted \|\| opts\.isDisposed\?\.\(\)\) return/)
})
test('stored weather and quality names must be own keys, not "constructor"', () => {
  assert.match(src, /Object\.hasOwn\(WEATHER_LABEL, stored\(STORE_KEYS\.weather\)\)/)
  assert.match(src, /Object\.hasOwn\(QUALITY, stored\(STORE_KEYS\.quality\)\)/)
})
test('dispose cancels in-flight network aborts and clears controllers', () => {
  assert.match(src, /zfDisposed = true\r?\n\s+netAbort\?\.abort\?\.\(\)/)
  assert.match(src, /files\?\.dispose\?\.\(\)/)
  assert.match(src, /wideSidebar\?\.dispose\?\.\(\)/)
})
test('snippet DnD and grip resize clean up active drag/pointer state on dispose', () => {
  assert.match(src, /stopActiveResize\?\.\(\)/)
  assert.match(src, /setActiveDragPayload\(null\)/)
})
test('navigation defers to native Hermes host.openSession and never writes host translucency', () => {
  assert.match(src, /host\?\.openSession\?\.\(/)
  assert.doesNotMatch(src, /hermes\.desktop\.translucency\.v2/)
  assert.doesNotMatch(src, /replaying = true/)
})
test('the solar fetch result is ignored after dispose', () => {
  assert.match(src, /zfDisposed = true/)
  assert.match(src, /\.then\(\(\) => \{\r?\n\s+if \(zfDisposed\) return/)
})
test('npm test runs every test file', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  assert.match(pkg.scripts.test, /tests\/?(\*\.test\.mjs)?$|skin\.test\.mjs/)
})
test('Zephyr leaves global host form radii and focus rings untouched while styling Zephyr cards', () => {
  assert.doesNotMatch(src, /--radius-scalar:\s*\.75/)
  assert.match(src, /border-radius: var\(--zf-radius, 12px\)/)
})
