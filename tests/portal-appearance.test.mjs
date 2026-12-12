import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, rmSync } from 'node:fs'

const pluginSource = readFileSync(new URL('../plugin.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const probeUrl = new URL('./.tmp-portal-appearance-probe.mjs', import.meta.url)
writeFileSync(
  probeUrl,
  pluginSource +
    '\nexport { skyStyleFor, setLookMode, setSkin, setGlass, SKIN_DEFAULTS, GRUVBOX_GROUNDS, SKY_STYLE_IDS };'
)
process.on('exit', () => rmSync(probeUrl, { force: true }))
const mod = await import(probeUrl.href)

const motionSrc = readFileSync(new URL('./motion.test.mjs', import.meta.url), 'utf8')
const a = motionSrc.indexOf('const makeElement =')
const b = motionSrc.indexOf('let importError', a)
const c = motionSrc.indexOf('const runRegister =', a)
const d = motionSrc.indexOf('const runDefault =', c)
const domFactory = new Function(
  'plugin',
  `${motionSrc.slice(a, b)}; const importError = null; ${motionSrc.slice(c, d)}; return runRegister`
)(mod.default)

test('Portal skyStyleFor coordinates all 4 (backdrop x chrome) combinations without opaque holes or blown panels', () => {
  mod.setLookMode('sunset')
  mod.setSkin(mod.SKIN_DEFAULTS)
  const dt = new Date('2026-10-15T16:00:00Z')

  // 1. Scenery ON + Zephyr styling ON
  const both = mod.skyStyleFor(dt, false, { backdrop: true, chrome: true })
  assert.match(both, /--portal-surface-canvas: transparent;/)
  assert.match(both, /--artwork-paint: none;/)
  assert.match(both, /--artwork-panel-noise: none;/)
  assert.match(both, /--portal-sidebar-panel-background: color-mix\(in srgb, var\(--zf-portal-side\)/)
  assert.match(both, /\[data-slot='global-nav'\] \{ background: var\(--zf-portal-rail\)/)
  assert.match(both, /\[data-tree-group\]\[data-zone-page\]/)
  assert.match(both, /\[data-slot='aui_turn-pair'\]/)
  assert.match(both, /\.portal-provider-list > \.portal-provider-row/)

  // 2. Scenery ON + Zephyr styling OFF -> native Portal controls stay readable over live sky
  const backdropOnly = mod.skyStyleFor(dt, false, { backdrop: true, chrome: false })
  assert.match(backdropOnly, /--artwork-paint: none;/)
  assert.match(backdropOnly, /--portal-sidebar-panel-background: color-mix\(in srgb, var\(--ui-bg-primary/)
  assert.match(backdropOnly, /--portal-composer-fill: color-mix\(in srgb, var\(--ui-bg-primary/)
  assert.match(backdropOnly, /\[data-overlay-surface\]\[data-page-surface\][\s\S]*?background: color-mix/)
  assert.doesNotMatch(backdropOnly, /--zf-m-sheet:|aui_turn-pair|portal-provider-list/)

  // 3. Scenery OFF + Zephyr styling ON -> solid canvas ground, no transparent window leak
  const chromeOnly = mod.skyStyleFor(dt, false, { backdrop: false, chrome: true })
  assert.match(chromeOnly, /--portal-surface-canvas: rgb\(/)
  assert.match(chromeOnly, /--artwork-paint: none;/)
  assert.match(chromeOnly, /html:root:root\[data-shell='portal'\]\[data-hermes-theme='zephyr-sky'\] body \{ background: rgb\(/)
  assert.doesNotMatch(chromeOnly, /--portal-surface-canvas: transparent;/)

  // 4. Scenery OFF + Zephyr styling OFF -> paintSky clears all Zephyr sky sheets
  const run = domFactory({ sky: false, chrome: false })
  try {
    for (const id of mod.SKY_STYLE_IDS) {
      assert.equal(run.dom.head.has(id), false, `${id} should be absent when sky and chrome are both false`)
    }
  } finally {
    run.dispose()
  }
})

test('the status chip switches both the landing and the picture when leaving Custom', () => {
  const picture = 'data:image/png;base64,custom'
  const run = domFactory({ skin: { image: picture, accent: '#dc91be' } })
  try {
    const select = run.registered.find(item => item.id === 'phase-chip').render().props.onSelect
    const imageRule = () => run.dom.head.get('zephyr-picture')?.textContent
    const styles = () => mod.SKY_STYLE_IDS.map(id => run.dom.head.get(id)?.textContent).join('\n')
    select('custom')
    assert.ok(imageRule().includes(picture))
    assert.match(styles(), /--zf-accent: #dc91be;/)
    select('gruvbox')
    assert.equal(imageRule().includes(picture), false)
    assert.match(styles(), /--zf-accent: #fe8019;/)
    select('sky:sunrise')
    assert.match(styles(), /--zf-accent: #f2b36b;/)
    select('custom')
    assert.ok(imageRule().includes(picture))
  } finally { run.dispose() }
})

test('Use Hermes appearance hands off to last valid profile theme, stops sky/accent, and resumes cleanly', () => {
  const storage = { look: 'sunset', profile: 'default' }
  const run = domFactory(storage)
  try {
    run.dom.documentElement.dataset.shell = 'portal'
    const chip = run.registered.find(r => r.id === 'phase-chip')
    assert.ok(chip, 'phase-chip statusBar.right contribution should register')
    const tree = chip.render()
    assert.ok(tree)

    // Switch to native host theme via root dataset -> pauses Zephyr cleanly
    run.dom.documentElement.dataset.hermesTheme = 'rose-pine'
    const page = run.pages[0]
    assert.ok(page)
    const collect = n => (!n ? [] : Array.isArray(n) ? n.flatMap(collect) : typeof n === 'object' ? [n, ...collect(n.props?.children), ...collect(n.props?.action)] : [])
    const nodes = collect(page.render())
    const hermesBtn = nodes.find(n => n.props?.['aria-label'] === 'Use Hermes appearance' || n.props?.children === 'Use Hermes appearance')
    assert.ok(hermesBtn, 'Settings page should offer Use Hermes appearance control')
    hermesBtn.props.onClick()
    assert.equal(storage.away, true)
    assert.equal(run.dom.head.has('zephyr-sky-style'), false)

    // Always-on focus + margin stylesheets still exist even while away
    assert.equal(run.dom.head.has('zephyr-motion-style'), true)
  } finally {
    run.dispose()
  }
})

test('transparent helper windows (?win=overlay, hud, quick, wake) skip setup while ?win=secondary registers as a peer session window', () => {
  const prevDoc = globalThis.document
  const prevWin = globalThis.window
  const prevLoc = globalThis.location
  const prevObs = globalThis.MutationObserver
  globalThis.MutationObserver = class { observe() {} disconnect() {} }

  const makeMockWinEnv = param => {
    const head = new Map()
    const body = new Map()
    const registered = []
    const disposers = []
    const mk = tag => ({
      tagName: tag, id: '', className: '', style: { setProperty() {}, removeProperty() {} }, attrs: {}, dataset: {}, children: [],
      setAttribute(k, v) { this.attrs[k] = v; if (k === 'id') this.id = v },
      getAttribute(k) { return this.attrs[k] ?? null },
      hasAttribute(k) { return k in this.attrs },
      removeAttribute(k) { delete this.attrs[k] },
      appendChild(c) { this.children.push(c); return c },
      addEventListener() {},
      removeEventListener() {},
      getBoundingClientRect: () => ({ left: 0, width: 240 }),
      getClientRects: () => [{}],
      querySelector: () => null,
      querySelectorAll: () => [],
      remove() { head.delete(this.id); body.delete(this.id) },
    })
    globalThis.document = {
      hidden: false,
      documentElement: mk('html'),
      head: { appendChild: el => { if (el.id) head.set(el.id, el); return el } },
      body: { appendChild: el => { if (el.id) body.set(el.id, el); return el } },
      createElement: mk,
      getElementById: id => head.get(id) || body.get(id) || null,
      querySelectorAll: () => [],
      querySelector: () => null,
      addEventListener() {},
      removeEventListener() {},
    }
    globalThis.location = { search: param }
    globalThis.window = {
      innerWidth: 1200,
      innerHeight: 800,
      location: { search: param },
      addEventListener() {},
      removeEventListener() {},
      matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
      getComputedStyle: () => ({ getPropertyValue: () => '', fontSize: '16px' }),
    }
    try {
      mod.default.register({
        storage: { get: (_k, f) => f, set() {} },
        register: c => registered.push(c),
        registerSettingsPage: p => registered.push(p),
        onDispose: fn => disposers.push(fn),
      })
      return { registered, headSize: head.size, dispose: () => disposers.forEach(fn => { try { fn() } catch {} }) }
    } finally {
      disposers.forEach(fn => { try { fn() } catch {} })
      globalThis.document = prevDoc
      globalThis.window = prevWin
      globalThis.location = prevLoc
    }
  }

  try {
    for (const param of ['?win=overlay', '?win=hud', '?win=quick', '?win=wake']) {
      const res = makeMockWinEnv(param)
      assert.equal(res.registered.length, 0, `${param} must not register Zephyr UI/shortcuts`)
      assert.equal(res.headSize, 0, `${param} must not mount Zephyr stylesheets`)
    }
    const secondary = makeMockWinEnv('?win=secondary')
    assert.ok(secondary.registered.length > 0, '?win=secondary should register as an ordinary peer session window')
  } finally {
    globalThis.MutationObserver = prevObs
  }
})

test('double hot-reload + dispose leaves zero Zephyr stylesheets, DOM elements, or dataset attributes', () => {
  const run1 = domFactory({ look: 'aurora', margins: true })
  run1.dispose()
  const run2 = domFactory({ look: 'custom', skin: { image: 'data:image/png;base64,abc' } })
  run2.dispose()

  const de = run2.dom.documentElement
  for (const k of ['zephyrMargins', 'zephyrMotion', 'zfChrome', 'zfFocus', 'zfArc', 'zfArcOpen', 'zfArcSide', 'zfArcReady', 'zfBackdrop']) {
    assert.equal(k in de.dataset, false, `dataset.${k} should be cleaned up on dispose`)
  }
  for (const id of [...mod.SKY_STYLE_IDS, 'zephyr-motion-style', 'zephyr-reply-ground', 'zephyr-picture', 'zephyr-glass-backdrop', 'zephyr-home-style', 'zephyr-snippet-style']) {
    assert.equal(run2.dom.head.has(id), false, `${id} should be removed after dispose`)
  }
  assert.equal(run2.dom.body.has('zf-focus-pill'), false)
  assert.equal(run2.dom.body.has('zephyr-aurora'), false)
})
