import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const source = (await readFile(new URL('../src/atmosphere.js', import.meta.url), 'utf8'))
  .replace("import { host } from '@hermes/plugin-sdk'", 'const host = globalThis.__atmosphereHost')

const atom = value => {
  const listeners = new Set()
  return { get: () => value, set(v) { value = v; for (const fn of listeners) fn(v) }, subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) } }
}

const setup = async (options = {}) => {
  let now = 1, next = 1
  const timers = new Map(), oldTimer = globalThis.setTimeout, oldClear = globalThis.clearTimeout, oldNow = Date.now
  globalThis.setTimeout = (fn, ms) => { const id = next++; timers.set(id, { fn, at: now + ms }); return id }
  globalThis.clearTimeout = id => timers.delete(id)
  Date.now = () => now
  const tick = ms => { const end = now + ms; while (true) { const entry = [...timers].sort((a,b) => a[1].at-b[1].at)[0]; if (!entry || entry[1].at > end) break; now = entry[1].at; timers.delete(entry[0]); entry[1].fn() } now = end }
  const children = []
  const element = () => ({ appendChild(el) { el.parent = this }, dataset: {}, style: { setProperty(k,v) { this[k] = v }, getPropertyValue(k) { return this[k] || '' } }, setAttribute() {}, remove() { this.removed = true; this.parent = null } })
  let card = null
  const surface = { dataset: { composerTarget: 'a' }, getAttribute: () => null, hasAttribute: () => false, querySelector: () => card, appendChild(el) { el.parent = this }, getBoundingClientRect: () => ({ top: 20, left: 50 }) }
  const surfaceB = { ...surface, dataset: { composerTarget: 'b' }, querySelector: () => null }
  const surfaces = [surface, surfaceB]
  globalThis.document = { body: { appendChild(el) { children.push(el) } }, head: { appendChild(el) { children.push(el) } }, documentElement: { dataset: {} }, createElement() { const el = element(); if (!this.created) this.created = []; this.created.push(el); return el }, querySelectorAll: () => surfaces, hasFocus: () => true, addEventListener() {}, removeEventListener() {} }
  const state = { busy: atom(false), awaitingResponse: atom(false), focusedSessionId: atom('a'), focusedStoredSessionId: atom(null) }
  globalThis.__atmosphereHost = { state }
  const opts = { level: atom('subtle'), motion: atom(true), agentLight: atom(true), sky: atom(true), appearance: atom('sky'), phase: atom('day'), pin: atom(null), weatherMode: atom('clear'), glassAtom: atom({ tint: 0 }), customEnabled: atom(false), reducedMotion: () => false, ...options }
  const { createAtmosphere } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64') + '#' + Math.random())
  const ctl = createAtmosphere(opts), detail = document.created[1]
  return { state, opts, ctl, detail, surface, surfaceB, tick, card(v) { card = v }, cleanup() { ctl.dispose(); delete globalThis.__atmosphereHost; delete globalThis.document; globalThis.setTimeout = oldTimer; globalThis.clearTimeout = oldClear; Date.now = oldNow } }
}

test('turns wait before appearing, finish once, and cancel on focus changes', async () => {
  const t = await setup()
  try {
    t.state.awaitingResponse.set(true); t.tick(449); assert.equal(t.detail.style.opacity, '0')
    t.state.awaitingResponse.set(false); t.tick(10); assert.equal(t.detail.style.opacity, '0')
    t.state.busy.set(true); t.tick(450); assert.equal(t.detail.style.opacity, '0.28')
    t.tick(16000); assert.equal(t.detail.style.opacity, '0')
    t.state.busy.set(false); t.state.awaitingResponse.set(true); t.state.focusedSessionId.set('b'); t.tick(500)
    assert.equal(t.detail.style.opacity, '0'); assert.equal(t.detail.parent, t.surfaceB)
  } finally { t.cleanup() }
})

test('attention is static and scene settings and custom preview are respected', async () => {
  const t = await setup()
  try {
    t.card({ getBoundingClientRect: () => ({ top: 80, left: 200 }) })
    t.state.busy.set(true)
    assert.equal(t.detail.dataset.state, 'attention'); assert.equal(t.detail.style['--zf-attention-left'], '118px')
    t.opts.appearance.set('gruvbox'); assert.equal(t.detail.dataset.scene, 'backwater')
    t.opts.glassAtom.set({ tint: 0.5 }); assert.equal(t.detail.dataset.scene, 'glass')
    t.opts.appearance.set('custom'); assert.equal(t.detail.style.opacity, '0')
    assert.equal(t.ctl.preview()['data-scene'], 'custom'); assert.equal(t.detail.style.opacity, '0')
    t.tick(3000); assert.equal(t.detail.style.opacity, '0')
    t.opts.customEnabled.set(true); assert.equal(t.detail.style.opacity, '0.13')
    t.opts.level.set('off'); assert.equal(t.detail.style.opacity, '0')
  } finally { t.cleanup() }
  assert.equal(t.detail.removed, true)
})


test('reduced motion, hidden windows and live storms keep the cue static', async () => {
  let weather = 95
  const t = await setup({ getWeatherCode: () => weather })
  try {
    t.opts.weatherMode.set('live'); t.state.busy.set(true); t.tick(450)
    assert.equal(t.detail.dataset.moving, 'false')
    weather = 3; t.opts.phase.set('dawn'); assert.equal(t.detail.dataset.moving, 'false')
    document.hidden = true; t.opts.phase.set('day'); assert.equal(t.detail.dataset.moving, 'false')
    document.hidden = false; t.opts.motion.set(false); assert.equal(t.detail.dataset.moving, 'false')
    assert.equal(t.detail.style.transition, 'none')
  } finally { t.cleanup() }
})

test('slow first responses and repeated waits preserve the remaining drift time', async () => {
  const t = await setup({ appearance: atom('aurora') })
  try {
    t.state.awaitingResponse.set(true)
    t.state.busy.set(true)
    t.tick(30000)
    assert.equal(t.detail.dataset.state, 'waiting')
    assert.equal(t.detail.dataset.moving, 'true')
    assert.equal(t.detail.style.opacity, '0.21')
    t.state.awaitingResponse.set(false)
    t.tick(6000)
    t.state.awaitingResponse.set(true)
    t.tick(20000)
    t.state.awaitingResponse.set(false)
    t.tick(9999)
    assert.equal(t.detail.dataset.state, 'working')
    assert.equal(t.detail.style.opacity, '0.21')
    t.tick(1)
    assert.equal(t.detail.style.opacity, '0')
    assert.equal(t.detail.dataset.moving, 'settling')
    t.opts.phase.set('night')
    t.tick(1000)
    assert.equal(t.detail.style.opacity, '0')
  } finally { t.cleanup() }
})

test('each scene has two visible levels and respects Off during a reply', async () => {
  const t = await setup({ customEnabled: atom(true) })
  try {
    t.state.busy.set(true)
    t.tick(450)
    for (const scene of ['sky', 'aurora', 'backwater', 'glass', 'custom']) {
      t.opts.glassAtom.set({ tint: scene === 'glass' ? 0.5 : 0 })
      t.opts.appearance.set(['backwater', 'glass'].includes(scene) ? 'gruvbox' : scene)
      assert.equal(t.detail.dataset.scene, scene)
      t.opts.level.set('subtle')
      const subtle = Number(t.detail.style.opacity)
      t.opts.level.set('expressive')
      assert.ok(subtle > 0 && Number(t.detail.style.opacity) > subtle)
      t.opts.level.set('off')
      assert.equal(t.detail.style.opacity, '0')
      assert.equal(t.detail.dataset.moving, 'false')
    }
  } finally { t.cleanup() }
})

test('switching chats clears a visible effect and cancels its deadline', async () => {
  const t = await setup()
  try {
    t.state.busy.set(true); t.tick(5000)
    t.state.focusedSessionId.set('b')
    assert.equal(t.detail.style.opacity, '0')
    assert.equal(t.detail.style.transition, 'none')
    t.state.busy.set(false); t.state.busy.set(true); t.tick(12000)
    assert.equal(t.detail.parent, t.surfaceB)
    assert.equal(t.detail.dataset.moving, 'true')
    t.state.busy.set(false)
    assert.equal(t.detail.dataset.moving, 'settling')
    assert.equal(t.detail.style.opacity, '0')
  } finally { t.cleanup() }
})
