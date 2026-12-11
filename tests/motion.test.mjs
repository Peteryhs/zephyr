import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const pluginPath = join(here, '..', 'plugin.js')
const pluginSource = readFileSync(pluginPath, 'utf8')
const tmpFile = join(here, '.tmp-motion-probe.mjs')
writeFileSync(tmpFile, pluginSource)
// a failing run must not leave the probe behind
process.on('exit', () => rmSync(tmpFile, { force: true }))

globalThis.fetch = async () => ({ ok: false })

let timerSeq = 0
globalThis.setTimeout = () => ++timerSeq
globalThis.clearTimeout = () => {}
globalThis.setInterval = () => ++timerSeq
globalThis.clearInterval = () => {}

const makeElement = (tag, head, body) => ({
  tagName: tag,
  id: '',
  className: '',
  textContent: '',
  children: [],
  attrs: {},
  dataset: {},
  isConnected: true,
  offsetWidth: 0,
  style: {
    cssText: '',
    setProperty(key, value) { this[key] = value },
    removeProperty(key) { delete this[key] }
  },
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  setAttribute(key, value) { this.attrs[key] = value },
  getAttribute(key) { return key in this.attrs ? this.attrs[key] : null },
  hasAttribute(key) { return key in this.attrs },
  removeAttribute(key) { delete this.attrs[key] },
  appendChild(child) { this.children.push(child); return child },
  append(...children) { this.children.push(...children) },
  prepend(...children) { this.children.unshift(...children) },
  removeChild(child) { this.children = this.children.filter(item => item !== child) },
  remove() { head.delete(this.id); body.delete(this.id); this.isConnected = false },
  contains: () => false,
  querySelector: () => null,
  querySelectorAll: () => [],
  closest: () => null,
  addEventListener: () => {},
  removeEventListener: () => {},
  getBoundingClientRect: () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }),
  getContext(kind) {
    if (kind === 'webgl' || kind === 'experimental-webgl') return null
    return { drawImage: () => {}, clearRect: () => {}, getImageData: () => ({ data: [] }), putImageData: () => {} }
  }
})

const installDom = () => {
  const head = new Map()
  const body = new Map()
  const documentElement = {
    style: { setProperty: () => {}, removeProperty: () => {} },
    dataset: {},
    attrs: {},
    setAttribute(key, value) { this.attrs[key] = value },
    getAttribute(key) { return key in this.attrs ? this.attrs[key] : null },
    hasAttribute(key) { return key in this.attrs },
    removeAttribute(key) { delete this.attrs[key] }
  }
  globalThis.document = {
    hidden: false,
    documentElement,
    createElement: tag => makeElement(tag, head, body),
    getElementById: id => head.get(id) || body.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {},
    head: { appendChild: el => { if (el.id) head.set(el.id, el); return el }, removeChild: el => head.delete(el.id) },
    body: { appendChild: el => { if (el.id) body.set(el.id, el); return el }, removeChild: el => body.delete(el.id) }
  }
  globalThis.window = {
    innerWidth: 1512,
    innerHeight: 945,
    devicePixelRatio: 2,
    matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
    addEventListener: () => {},
    removeEventListener: () => {},
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    getComputedStyle: () => ({ getPropertyValue: () => '', fontSize: '16px' })
  }
  globalThis.getComputedStyle = globalThis.window.getComputedStyle
  globalThis.matchMedia = globalThis.window.matchMedia
  globalThis.requestAnimationFrame = globalThis.window.requestAnimationFrame
  globalThis.cancelAnimationFrame = globalThis.window.cancelAnimationFrame
  globalThis.addEventListener = () => {}
  globalThis.removeEventListener = () => {}
  return { head, body, documentElement }
}

let importError = null
let plugin = null
try {
  plugin = (await import('./.tmp-motion-probe.mjs')).default
} catch (error) {
  importError = error
}

const runRegister = storage => {
  const dom = installDom()
  const registered = []
  const pages = []
  const disposers = []
  let error = importError
  if (!error && plugin) {
    try {
      plugin.register({
        storage: {
          get: (key, fallback) => (key in storage ? storage[key] : fallback),
          set: (key, value) => { storage[key] = value }
        },
        register: contribution => registered.push(contribution),
        registerSettingsPage: page => pages.push(page),
        onDispose: fn => disposers.push(fn)
      })
    } catch (registerError) {
      error = registerError
    }
  }
  return {
    dom,
    registered,
    pages,
    error,
    dispose: () => disposers.forEach(fn => { try { fn() } catch {} })
  }
}

const runDefault = runRegister({})
const defaultStyleEl = runDefault.dom.head.get('zephyr-motion-style')
const defaultSheet = defaultStyleEl?.textContent || ''
const defaultKeyBefore = 'zephyrMotion' in runDefault.dom.documentElement.dataset
runDefault.dispose()
const defaultStyleRemoved = !runDefault.dom.head.has('zephyr-motion-style')
const defaultKeyAfter = 'zephyrMotion' in runDefault.dom.documentElement.dataset

const runOff = runRegister({ motion: false })
const offKeyBefore = runOff.dom.documentElement.dataset.zephyrMotion
const offStyleBefore = runOff.dom.head.has('zephyr-motion-style')
runOff.dispose()
const offStyleRemoved = !runOff.dom.head.has('zephyr-motion-style')
const offKeyAfter = 'zephyrMotion' in runOff.dom.documentElement.dataset

const runFreshDefault = runRegister({})
const freshDefaultKey = 'zephyrMotion' in runFreshDefault.dom.documentElement.dataset
runFreshDefault.dispose()

rmSync(tmpFile, { force: true })

const sheetCss = defaultSheet.replace(/\/\*[\s\S]*?\*\//g, '')

const parseCss = css => {
  const roots = []
  const stack = []
  let textStart = 0
  for (let index = 0; index < css.length; index++) {
    const char = css[index]
    if (char === '{') {
      const node = { selector: css.slice(textStart, index).trim(), body: '', bodyStart: index + 1, children: [] }
      if (stack.length) stack[stack.length - 1].children.push(node)
      else roots.push(node)
      stack.push(node)
      textStart = index + 1
    } else if (char === '}') {
      const node = stack.pop()
      if (node) node.body = css.slice(node.bodyStart, index)
      textStart = index + 1
    }
  }
  return roots
}
const flattenRules = rules => rules.flatMap(rule => [rule, ...flattenRules(rule.children)])
const flat = flattenRules(parseCss(sheetCss))

const splitTopLevel = value => {
  const parts = []
  let depth = 0
  let current = ''
  for (const char of value) {
    if (char === '(') depth++
    else if (char === ')') depth = Math.max(0, depth - 1)
    if (char === ',' && depth === 0) { parts.push(current.trim()); current = ''; continue }
    current += char
  }
  parts.push(current.trim())
  return parts.filter(Boolean)
}

const TOKENS = [['--zf-t-1', 140], ['--zf-t-2', 200], ['--zf-t-3', 280]]
const ALLOWED = new Set(['opacity', 'transform', 'display', 'color', 'background-color', 'border-color', 'box-shadow', 'outline-color', 'scale', 'translate'])
const escapeRegExp = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const tokenMsFrom = (text, token) => {
  const match = text.match(new RegExp(escapeRegExp(token) + ':\\s*([\\d.]+)ms'))
  return match ? Number(match[1]) : null
}
const registerMessage = run => run.error ? `\nregister() threw:\n${run.error.stack || run.error.message}` : ''

test('the always-on sheet defines the three duration tokens and both off-switches', () => {
  assert.ok(!importError, `plugin.js should import through the tests/node_modules shims:${importError ? '\n' + (importError.stack || importError.message) : ''}`)
  assert.ok(plugin, 'plugin.js should export a default plugin')
  assert.ok(!runDefault.error, `register() should run against the rig${registerMessage(runDefault)}`)
  assert.ok(defaultStyleEl, "register() should append <style id='zephyr-motion-style'> to document.head")
  assert.ok(defaultSheet.trim().length > 0, 'the motion sheet should not be empty')
  const root = flat.find(rule => rule.selector === ':root')
  assert.ok(root, 'the motion sheet should define :root tokens')
  for (const [token, ms] of TOKENS) {
    const value = tokenMsFrom(root.body, token)
    assert.equal(value, ms, `:root should define ${token}: ${ms}ms; got ${value}ms from:\n${root.body}`)
  }
  const offGate = flat.find(rule => /html\[data-zephyr-motion=['"]off['"]\]/.test(rule.selector))
  assert.ok(offGate, "the sheet should carry the html[data-zephyr-motion='off'] gate")
  for (const [token] of TOKENS) {
    const value = tokenMsFrom(offGate.body, token)
    assert.ok(value !== null && value <= 1, `the Motion-off gate should collapse ${token} to at most 1ms; got ${value}`)
  }
  const reducedBlocks = flat.filter(rule => rule.selector.startsWith('@media') && /prefers-reduced-motion/.test(rule.selector))
  assert.ok(reducedBlocks.length > 0, 'the sheet should carry an @media (prefers-reduced-motion: reduce) block')
  const zeroes = reducedBlocks.find(rule =>
    TOKENS.every(([token]) => {
      const value = tokenMsFrom(rule.body, token)
      return value !== null && value <= 1
    }))
  assert.ok(zeroes, 'the reduced-motion block should collapse all three tokens to at most 1ms; got:\n' + reducedBlocks.map(rule => rule.body).join('\n---\n'))
})

test('host-owned work fold, exit ghosts, and session-switch curtain are retired', () => {
  assert.doesNotMatch(sheetCss, /data-zephyr-work-collapsed/, 'native Worked for disclosure handles work folds')
  assert.doesNotMatch(sheetCss, /aui_background-result|lastWorkBlockOf|chainsOf/)
  assert.doesNotMatch(sheetCss, /data-zephyr-settling/, 'native host owns session switch transitions')
  assert.doesNotMatch(sheetCss, /\.zf-ghost/, 'native host owns exit animations; clone ghosts are retired')
  assert.doesNotMatch(sheetCss, /data-state=['"](?:open|closed)['"]/, 'native Radix primitives own popup entrance/exit')
  assert.doesNotMatch(pluginSource, /zephyr-chat-slide|zephyr-chat-enter/)
})

test('Zephyr-owned ambient agent lights and Focus mode pill stay scoped and reversible', () => {
  const pill = flat.find(rule => rule.selector === '#zf-focus-pill')
  assert.ok(pill, '#zf-focus-pill should remain in MOTION_CSS')
  assert.match(pill.body, /transition:\s*opacity\s+var\(--zf-t-2\)\s+var\(--zf-ease\)/)
  assert.ok(flat.some(rule => /\[data-zf-focus='on'\]/.test(rule.selector)), 'Focus rules stay always-on in MOTION_CSS')
  assert.ok(flat.some(rule => /\[data-zephyr-margins='spacious'\]/.test(rule.selector)), '46rem margin opt-in stays always-on in MOTION_CSS')
  assert.ok(flat.some(rule => /@keyframes zf-agent-settle/.test(rule.selector)), 'one-shot agent settle animation exists')
})

test('the old chat slide is gone from the sheet and the source', () => {
  assert.ok(!flat.some(rule => rule.selector === '.zephyr-chat-slide'), '.zephyr-chat-slide should no longer exist')
  assert.ok(!/zephyr-chat-slide|zephyr-chat-enter/.test(pluginSource), 'no chat-slide leftovers anywhere in plugin.js')
})

test('every motion declaration stays on the allow-list with token durations', () => {
  const offenders = []
  // curly-brace-free spelling check: var() bodies may contain anything, so
  // replace them before looking for raw timing functions
  const rawEasing = value => /(cubic-bezier\(|\b(?:linear|ease|ease-in|ease-out|ease-in-out|steps)\b)/.test(value.replace(/var\([^)]*\)/g, 'var'))
  for (const match of sheetCss.matchAll(/(?<![-\w])transition:\s*([^;]+);/gi)) {
    for (const segment of splitTopLevel(match[1])) {
      if (segment.toLowerCase() === 'none') continue
      const property = segment.split(/\s+/)[0].toLowerCase()
      if (!ALLOWED.has(property)) offenders.push(`transition property "${property}": ${segment}`)
      if (!/var\(--zf-t-[123]\)/.test(segment)) offenders.push(`transition without a --zf-t duration: ${segment}`)
      if (rawEasing(segment)) offenders.push(`transition with a raw easing: ${segment}`)
    }
  }
  for (const match of sheetCss.matchAll(/(?<![-\w])animation:\s*([^;]+);/gi)) {
    if (!/var\(--zf-t-[123]\)/.test(match[1])) offenders.push(`animation without a --zf-t duration: ${match[1]}`)
    if (rawEasing(match[1])) offenders.push(`animation with a raw easing: ${match[1]}`)
  }
  for (const match of sheetCss.matchAll(/(?<![-\w])animation-duration:\s*([^;]+);/g)) {
    if (!/var\(--zf-t-[123]\)/.test(match[1])) offenders.push(`animation-duration without a --zf-t duration: ${match[1]}`)
  }
  // longhands and delays must not be a side door around the shorthand audit
  for (const match of sheetCss.matchAll(/(?<![-\w])transition-(?:duration|delay):\s*([^;]+);/g)) {
    if (!/var\(--zf-t-[123]\)/.test(match[1])) offenders.push(`transition longhand without a --zf-t duration: ${match[1]}`)
  }
  for (const match of sheetCss.matchAll(/(?<![-\w])transition-property:\s*([^;]+);/g)) {
    for (const property of splitTopLevel(match[1])) {
      if (!ALLOWED.has(property)) offenders.push(`transition-property "${property}" is not allow-listed`)
    }
  }
  for (const keyframes of flat.filter(rule => rule.selector.startsWith('@keyframes'))) {
    for (const step of keyframes.children) {
      for (const match of step.body.matchAll(/([a-z-]+)\s*:/g)) {
        if (!ALLOWED.has(match[1])) offenders.push(`${keyframes.selector} animates "${match[1]}"`)
      }
    }
  }
  assert.deepEqual(offenders, [], 'motion may only touch the allow-listed properties with token durations')
  const rawTimes = []
  for (const line of sheetCss.split('\n')) {
    if (!/(?<![\w-])\d+(?:\.\d+)?(?:ms|s)(?![\w-])/i.test(line)) continue
    if (/^\s*--zf-t-[123]:\s*[\d.]+ms;?\s*$/.test(line)) continue
    rawTimes.push(line.trim())
  }
  assert.deepEqual(rawTimes, [], 'time literals may only appear on the :root token lines and the off-gates')
})

test('the Motion setting toggles the root attribute and dispose cleans up', () => {
  assert.ok(!runDefault.error, `register() should run against the rig${registerMessage(runDefault)}`)
  assert.equal(defaultKeyBefore, false, 'with default storage the zephyrMotion key should be absent')
  assert.ok(defaultStyleEl, 'the default run should mount the motion style element')
  assert.equal(defaultStyleRemoved, true, 'dispose should remove the motion style element')
  assert.equal(defaultKeyAfter, false, 'dispose should leave no zephyrMotion key behind')

  assert.ok(!runOff.error, `register() with motion: false should run${registerMessage(runOff)}`)
  assert.equal(offStyleBefore, true, 'the motion-off run should still mount the motion style element')
  assert.equal(offKeyBefore, 'off', "with motion: false the root should carry data-zephyr-motion='off'")
  runOff.dispose()
  assert.equal(offStyleRemoved, true, 'dispose should remove the motion style element')
  assert.equal(offKeyAfter, false, 'dispose should clear the data-zephyr-motion attribute')

  assert.ok(!runFreshDefault.error, `the fresh default register() should run${registerMessage(runFreshDefault)}`)
  assert.equal(freshDefaultKey, false, 'a fresh register with default storage should leave the key absent')
})
