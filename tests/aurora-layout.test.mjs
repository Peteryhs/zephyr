import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { portalChromeCss } from '../src/styles/portal.js'

const src = readFileSync(new URL('../plugin.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const cut = (start, end) => {
  const a = src.indexOf(start), b = src.indexOf(end, a)
  assert.ok(a >= 0 && b > a)
  return src.slice(a, b)
}

test('Aurora and previews preserve the reduced-motion cap', () => {
  const body = cut('const curFps =', '  const stepBlur')
  for (const fast of [false, true]) {
    for (const aurora of [false, true]) {
      const fps = new Function('run', 'live', 'document', `${body}; return curFps()`)(
        { fps: 0.25, aurora }, { fast }, { hasFocus: () => true })
      assert.equal(fps, 0.25)
    }
  }
})

test('Aurora honours Low and Balanced frame rates', () => {
  const body = cut('const curFps =', '  const stepBlur')
  for (const fps of [4, 8, 16]) {
    assert.equal(new Function('run', 'live', 'document', `${body}; return curFps()`)(
      { fps, aurora: true }, { fast: false }, { hasFocus: () => true }), fps)
  }
})

test('star twinkle is bounded, timer-driven and pauses with window and motion state', () => {
  const body = cut('    let syncAuroraStars =', '    // ── Tabs:')
  const canvases = [], disposers = [], timers = new Map()
  let timerId = 0, focused = true, reducedMotion = false, skyEnabled = true, motionChange
  const setTimer = (fn, delay) => { const id = ++timerId; timers.set(id, { fn, delay }); return id }
  const clearTimer = id => timers.delete(id)
  const context = { clearRect() {}, fillRect() {}, beginPath() {}, arc() {}, fill() {}, createRadialGradient: () => ({ addColorStop() {} }) }
  const make = tag => {
    const el = { style: {}, children: [], setAttribute() {}, appendChild(c) { this.children.push(c); c.parentNode = this }, getContext: () => context, remove() {} }
    if (tag === 'canvas') canvases.push(el)
    return el
  }
  const doc = { hidden: false, hasFocus: () => focused, documentElement: { dataset: { hermesTheme: 'zephyr-sky' } }, body: make('body'), createElement: make, getElementById: () => null, addEventListener() {}, removeEventListener() {} }
  const win = { innerWidth: 320, innerHeight: 200, devicePixelRatio: 2, addEventListener() {}, removeEventListener() {} }
  const media = { get matches() { return reducedMotion }, addEventListener: (name, fn) => { motionChange = fn }, removeEventListener() {} }
  const sync = new Function('ctx', 'document', 'window', 'MutationObserver', 'stored', 'STORE_KEYS', 'AURORA_THEME', 'SKY_THEME', 'matchMedia', 'setTimeout', 'clearTimeout', `${body}; return syncAuroraStars`)(
    { onDispose: fn => disposers.push(fn) }, doc, win, class { observe() {} disconnect() {} }, key => key === 'sky' ? skyEnabled : undefined, { sky: 'sky' }, 'zephyr-aurora', 'zephyr-sky', () => media, setTimer, clearTimer)
  assert.equal(canvases.length, 0)
  doc.documentElement.dataset.hermesTheme = 'zephyr-aurora'
  doc.hidden = true
  sync()
  assert.equal(canvases.length, 0)
  reducedMotion = true
  doc.hidden = false
  sync()
  assert.equal(canvases.length, 2)
  assert.equal(canvases[0].width, 480)
  assert.equal(timers.size, 0) // Neither meteors nor twinkle wake a reduced-motion window.
  assert.ok(canvases.every(c => c.style.opacity === '0.5'))
  assert.ok(!canvases.some(c => 'animationPlayState' in c.style))
  reducedMotion = false
  motionChange()
  assert.ok([...timers.values()].some(t => t.delay === 250))
  assert.deepEqual(canvases.map(c => c.style.opacity), ['0', '1'])
  const opacity = canvases[0].style.opacity
  const twinkle = [...timers.values()].find(t => t.delay === 250).fn
  timers.delete([...timers.entries()].find(([, t]) => t.delay === 250)[0])
  twinkle()
  assert.notEqual(canvases[0].style.opacity, opacity)
  const next = [...timers.values()].find(t => t.delay === 250).fn
  timers.delete([...timers.entries()].find(([, t]) => t.delay === 250)[0])
  next()
  assert.notEqual(canvases[0].style.opacity, opacity)
  assert.ok(canvases.every(c => Number(c.style.opacity) >= 0 && Number(c.style.opacity) <= 1))
  assert.ok(Math.abs(canvases.reduce((sum, c) => sum + Number(c.style.opacity), 0) - 1) < 1e-9)
  sync()
  assert.equal(canvases.length, 2)
  doc.hidden = true
  sync()
  assert.ok(![...timers.values()].some(t => t.delay === 250))
  doc.hidden = false
  focused = false
  sync()
  assert.ok(![...timers.values()].some(t => t.delay === 250))
  focused = true
  reducedMotion = true
  motionChange()
  assert.ok(![...timers.values()].some(t => t.delay === 250))
  assert.ok(canvases.every(c => c.style.opacity === '0.5'))
  reducedMotion = false
  motionChange()
  assert.ok([...timers.values()].some(t => t.delay === 250))
  skyEnabled = false
  sync()
  assert.equal(timers.size, 0)
  assert.ok(canvases.every(c => !c.width && !c.height))
  skyEnabled = true
  sync()
  assert.equal(canvases.length, 4)
  assert.equal(canvases[2].width, 480)
  assert.ok([...timers.values()].some(t => t.delay === 250))
  disposers.forEach(fn => fn())
  assert.ok(![...timers.values()].some(t => t.delay === 250))
})

test('the Aurora star layer hides and returns when Sky changes', () => {
  const body = cut('const sync = () => {\n        const on = (document.documentElement.dataset.hermesTheme === AURORA_THEME', '\n      document.body.appendChild(host)')
  let sky = true, draws = 0
  const host = { style: {}, parentNode: {} }
  const doc = { documentElement: { dataset: { hermesTheme: 'zephyr-aurora' } }, body: host.parentNode, getElementById: () => null }
  const sync = new Function('document', 'host', 'AURORA_THEME', 'stored', 'STORE_KEYS', 'draw', 'SKY_THEME', 'layers', 'syncTwinkle', `let drawnFor = ''; ${body}; return sync`)(
    doc, host, 'zephyr-aurora', key => key === 'sky' ? sky : false, { sky: 'sky' }, () => draws++, 'zephyr-sky', [], () => {})
  sync()
  assert.equal(host.style.display, 'block')
  sky = false
  sync()
  assert.equal(host.style.display, 'none')
  assert.equal(draws, 1)
  sky = true
  sync()
  assert.equal(host.style.display, 'block')
  doc.documentElement.dataset.hermesTheme = 'zephyr-night'
  sync()
  assert.equal(host.style.display, 'none')
})

test('Portal Aurora leaves the live transcript clear and keeps its composer glow', () => {
  const css = portalChromeCss({ gruv: false, glass: false, zf: { tint: [20, 20, 25], night: 1 }, aurora: true, sideDensity: 0.9 }).join('\n')
  assert.doesNotMatch(css, /\[data-slot='aui_thread-viewport'\][^{}]*\{[^}]*background-image:/)
  assert.match(css, /\[data-chat-surface\] \[data-slot='composer-surface'\] \{\s*box-shadow:/)
  assert.doesNotMatch(src, /#zf-home\s*\{[^}]*position:\s*fixed/)
})

test('wide-sidebar morph respects reduced motion and hidden documents without fixed #zf-home overlay', () => {
  const morphBlock = cut('const morph = fn => {', 'const clearAttrs =')
  assert.match(morphBlock, /prefers-reduced-motion: reduce/)
  assert.match(morphBlock, /document\.hidden/)
  assert.match(morphBlock, /viewTransitionName = 'zf-side'/)
  assert.match(src, /#zf-underside-wrap/)
})
