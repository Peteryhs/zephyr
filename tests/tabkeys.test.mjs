// Tab cycling is handed off to Hermes (`session.next` / `session.prev`).
// Zephyr must not hijack Cmd+Option+Left/Right or discard `[data-slot="pane-tab"]`
// elements when painting ambient tab lights.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const src = readFileSync(new URL('../plugin.js', import.meta.url), 'utf8')

test('duplicate tab cycling keybinds and global Arrow keydown interceptors are retired', () => {
  assert.doesNotMatch(src, /zephyr\.tabNext/)
  assert.doesNotMatch(src, /zephyr\.tabPrev/)
  assert.doesNotMatch(src, /window\.addEventListener\('keydown', onTabChord, true\)/)
  assert.match(src, /session\.next \/ session\.prev|Keyboard Shortcuts/i)
})

test('ambient tab lights and Portal tab pills do not filter out data-slot="pane-tab"', () => {
  assert.doesNotMatch(src, /:not\(\[data-slot='pane-tab'\]\)/)
  assert.match(src, /\[role='tab'\]\[data-tree-tab\]:not\(\[data-zf-arc-col\] \*\)\[data-zf-tab-state\]/)
  const tabKeyFnStart = src.indexOf('const tabSessionKey =')
  assert.ok(tabKeyFnStart > 0)
  const slice = src.slice(tabKeyFnStart, src.indexOf('const sync =', tabKeyFnStart))
  assert.doesNotMatch(slice, /pane-tab/)
})

test('Settings exposes legacy shortcut migration guidance without overwriting native defaults', () => {
  assert.match(src, /Hermes Desktop now natively handles tab cycling \(Ctrl\+Tab \/ Keyboard Shortcuts\)/)
})
