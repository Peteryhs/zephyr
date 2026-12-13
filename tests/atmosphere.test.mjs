import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const source = (await readFile(new URL('../src/atmosphere.js', import.meta.url), 'utf8'))
  .replace("'./dom-changes.js'", JSON.stringify(new URL('../src/dom-changes.js', import.meta.url).href))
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
  let card = null
  const surfaces = ['a', 'b'].map(session => ({
    dataset: { composerTarget: 'tile:' + session },
    querySelector: () => session === 'a' && card,
  }))
  globalThis.document = {
    body: {}, documentElement: { dataset: {} }, querySelectorAll: () => surfaces, hasFocus: () => true,
    createElement() { throw new Error('Atmosphere must never create an overlay') },
  }
  const state = { busy: atom(false), awaitingResponse: atom(false), focusedSessionId: atom('a'), focusedStoredSessionId: atom(null) }
  globalThis.__atmosphereHost = { state }
  const renderer = { setActivity(amount, immediate) { this.amount = amount; this.immediate = immediate } }
  const opts = {
    level: atom('subtle'), motion: atom(true), agentLight: atom(true), sky: atom(true),
    appearance: atom('sky'), weatherMode: atom('clear'), customEnabled: atom(false),
    reducedMotion: () => false, getSky: () => renderer, previewing: atom(false), ...options,
  }
  const { createAtmosphere } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64') + '#' + Math.random())
  const ctl = createAtmosphere(opts)
  return { state, opts, ctl, renderer, data: document.documentElement.dataset, tick, card(v) { card = v; ctl.sync() },
    cleanup() {
      ctl.dispose()
      delete globalThis.__atmosphereHost
      delete globalThis.document
      globalThis.setTimeout = oldTimer
      globalThis.clearTimeout = oldClear
      Date.now = oldNow
    },
  }
}

test('quick turns never accelerate the background and long work stays active until idle', async () => {
  const t = await setup({ level: atom('expressive') })
  try {
    t.state.awaitingResponse.set(true); t.tick(449)
    assert.equal(t.renderer.amount, 0)
    t.state.awaitingResponse.set(false); t.tick(10)
    assert.equal(t.renderer.amount, 0)
    t.state.awaitingResponse.set(true); t.tick(30000)
    assert.equal(t.renderer.amount, .75)
    t.state.busy.set(true); t.state.awaitingResponse.set(false); t.tick(60000)
    assert.equal(t.renderer.amount, 1)
    t.state.busy.set(false)
    assert.equal(t.renderer.amount, 0)
    assert.equal(t.renderer.immediate, false)
    assert.equal(t.data.zfActivity, undefined)
  } finally { t.cleanup() }
})

test('attention and focus changes cancel the previous speed immediately', async () => {
  const t = await setup()
  try {
    t.state.busy.set(true); t.tick(450)
    assert.equal(t.renderer.amount, .45)
    t.card({}); t.tick(1000)
    assert.equal(t.renderer.amount, 0)
    assert.equal(t.renderer.immediate, true)
    t.state.focusedSessionId.set('b'); t.tick(450)
    assert.equal(t.renderer.amount, .45)
    t.state.focusedSessionId.set('a')
    assert.equal(t.renderer.amount, 0)
    assert.equal(t.renderer.immediate, true)
  } finally { t.cleanup() }
})

test('preview uses the current backdrop for eight seconds, supports cancellation and requires picture consent', async () => {
  const t = await setup({ appearance: atom('custom'), getSky: () => null })
  try {
    t.ctl.preview()
    assert.equal(t.ctl.previewing.get(), false)
    t.opts.customEnabled.set(true); t.ctl.preview(); t.tick(7999)
    assert.equal(t.data.zfActivity, 'subtle')
    assert.equal(t.ctl.previewing.get(), true)
    t.tick(1)
    assert.equal(t.data.zfActivity, undefined)
    assert.equal(t.ctl.previewing.get(), false)
    t.ctl.preview(); t.ctl.preview()
    assert.equal(t.data.zfActivity, undefined)
    t.ctl.preview()
  } finally { t.cleanup() }
  assert.equal(t.data.zfActivity, undefined)
  assert.equal(t.ctl.previewing.get(), false)
})

test('live storms suppress Sky, and reduced motion, hidden and unfocused windows stop acceleration', async () => {
  let weather = 95, reduced = false
  const t = await setup({ getWeatherCode: () => weather, reducedMotion: () => reduced, weatherMode: atom('live') })
  try {
    t.state.busy.set(true); t.tick(550)
    assert.equal(t.renderer.amount, 0)
    weather = 3; t.ctl.sync(); t.tick(550)
    assert.equal(t.renderer.amount, .45)
    t.opts.weatherMode.set('storm')
    assert.equal(t.renderer.amount, 0)
    t.opts.appearance.set('aurora'); t.tick(550)
    assert.equal(t.renderer.amount, .45)
    for (const toggle of [v => { document.hidden = v }, v => { document.hasFocus = () => !v }, v => { reduced = v }]) {
      toggle(true); t.ctl.sync()
      assert.equal(t.renderer.amount, 0)
      assert.equal(t.renderer.immediate, true)
      toggle(false); t.ctl.sync(); t.tick(450)
      assert.equal(t.renderer.amount, .45)
    }
  } finally { t.cleanup() }
})

test('scene, level and master settings take effect during a turn', async () => {
  const t = await setup({ customEnabled: atom(true) })
  try {
    t.state.busy.set(true)
    for (const scene of ['sky', 'aurora', 'gruvbox', 'custom']) {
      t.opts.appearance.set(scene)
      t.opts.level.set('subtle'); t.tick(450)
      assert.equal(t.data.zfActivity, 'subtle')
      assert.equal(t.renderer.amount, .45)
      t.opts.level.set('expressive')
      assert.equal(t.data.zfActivity, 'expressive')
      assert.equal(t.renderer.amount, 1)
      t.opts.level.set('off')
      assert.equal(t.data.zfActivity, undefined)
      assert.equal(t.renderer.amount, 0)
    }
    t.opts.level.set('expressive')
    for (const key of ['motion', 'agentLight', 'sky', 'customEnabled']) {
      t.tick(450)
      assert.equal(t.renderer.amount, 1)
      t.opts[key].set(false)
      assert.equal(t.renderer.amount, 0)
      t.opts[key].set(true)
    }
    t.opts.appearance.set('hermes'); t.tick(500)
    assert.equal(t.renderer.amount, 0)
  } finally { t.cleanup() }
})

test('a replacement renderer joins the current turn and disposal releases it', async () => {
  let amount = null, current = null
  const t = await setup({ getSky: () => current })
  try {
    t.state.busy.set(true); t.tick(500)
    current = { setActivity(v) { amount = v } }
    t.ctl.sync()
    assert.equal(amount, .45)
    t.ctl.dispose()
    t.state.busy.set(false); t.state.busy.set(true); t.tick(500)
    assert.equal(amount, 0)
  } finally { t.cleanup() }
})
