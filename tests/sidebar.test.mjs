// Wide hover-to-reveal sidebar (>= 1024px wide Portal/Classic breakpoint).
// Narrow sidebars, toggle interception, and Sessions/Bots sliding switch are
// handed off to Hermes Portal.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, rmSync } from 'node:fs'

const src = readFileSync(new URL('../plugin.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const probe = new URL('./.tmp-sidebar-probe.mjs', import.meta.url)
writeFileSync(probe, src + '\nexport { createWideSidebarController };')
process.on('exit', () => rmSync(probe, { force: true }))
const { createWideSidebarController } = await import(probe.href)

test('Portal and Classic wide floating sidebar CSS sits inside @media (min-width: 1024px) with neutral matte backing', () => {
  const idx = src.indexOf('export const portalChromeCss') >= 0 ? src.indexOf('export const portalChromeCss') : src.indexOf('const portalChromeCss =')
  assert.ok(idx > 0)
  const block = src.slice(idx, src.indexOf('export const skyStyleFor') >= 0 ? src.indexOf('export const skyStyleFor') : src.indexOf('const skyStyleFor', idx))
  assert.match(block, /@media \(min-width: 1024px\)/)
  assert.match(block, /data-zf-arc-side='left'/)
  assert.match(block, /data-zf-arc-side='right'/)
  assert.match(block, /background: var\(--zf-m-solid/)
  assert.match(block, /box-shadow: var\(--zf-lift-float\)/)
  assert.match(block, /border-radius: 16px/)
})

test('Classic Sessions/Bots switch, 640px narrow close timer, and Cmd+S hijack are retired', () => {
  assert.doesNotMatch(src, /zf-seg/)
  assert.doesNotMatch(src, /mod\+s/i)
  assert.doesNotMatch(src, /window\.innerWidth < 640/)
})

test('createWideSidebarController gates on >= 1024px, detects side, honors zephyr.arc.v1, and disposes cleanly', () => {
  const prevDoc = globalThis.document
  const prevWin = globalThis.window
  const prevStorage = globalThis.localStorage
  const prevObs = globalThis.MutationObserver

  const makeEl = (tag, attrs = {}) => ({
    tagName: tag.toUpperCase(),
    id: '',
    className: '',
    children: [],
    attrs: { ...attrs },
    dataset: {},
    style: { removeProperty(k) { delete this[k] }, setProperty(k, v) { this[k] = v } },
    listeners: {},
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v) },
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null },
    hasAttribute(k) { return k in this.attrs },
    removeAttribute(k) { delete this.attrs[k] },
    appendChild(c) { c.parentElement = this; this.children.push(c); return c },
    remove() { this.removed = true },
    addEventListener(t, fn) { (this.listeners[t] ||= []).push(fn) },
    removeEventListener(t, fn) { this.listeners[t] = (this.listeners[t] || []).filter(f => f !== fn) },
    querySelector: () => null,
    getClientRects: () => [{}],
    getBoundingClientRect: () => attrs._rect || { left: 980, width: 280 },
    contains: () => false,
  })

  const root = makeEl('html')
  const col = makeEl('div', { 'data-tree-group': '1', 'data-zone-pane': 'sessions', _rect: { left: 980, width: 280 } })
  const header = makeEl('div', { 'data-slot': 'panel-header' })
  col.querySelector = sel => (sel.includes('panel-header') ? header : null)
  const body = makeEl('body')
  const store = new Map()
  const registered = []

  globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) }
  globalThis.window = {
    innerWidth: 1023,
    addEventListener() {},
    removeEventListener() {},
  }
  globalThis.document = {
    hidden: false,
    documentElement: root,
    body,
    createElement: tag => makeEl(tag),
    querySelectorAll: sel => (sel.includes("data-zone-pane='sessions'") ? [col] : []),
    querySelector: () => null,
    addEventListener() {},
    removeEventListener() {},
  }
  globalThis.MutationObserver = class { observe() {} disconnect() {} }

  try {
    const chromeOn = { get: () => true, subscribe: () => () => {} }
    const ctl = createWideSidebarController({
      ctx: { register: r => registered.push(r) },
      chromeOn,
      onLayoutChange: () => {},
      isDisposed: () => false,
    })

    // Below 1024px (Medium/Compact): no floating override applied.
    assert.equal(root.dataset.zfArc, undefined)
    assert.equal(col.hasAttribute('data-zf-arc-col'), false)

    // Keybind uses defaults: [] so native shortcuts are untouched.
    const kb = registered.find(r => r.id === 'keybind.floatingSidebar')
    assert.deepEqual(kb.data.defaults, [])

    // At 1024px: defaults to floating on first install, detects right-docked sidebar.
    globalThis.window.innerWidth = 1024
    ctl.sync()
    assert.equal(root.dataset.zfArc, '1')
    assert.equal(root.dataset.zfArcSide, 'right')
    assert.equal(col.getAttribute('data-zf-arc-col'), '1')

    // Toggle persists '0' (pinned) cleanly.
    ctl.toggle()
    assert.equal(store.get('zephyr.arc.v1'), '0')
    assert.equal(root.dataset.zfArc, undefined)

    ctl.dispose()
    assert.equal(root.dataset.zfArcSide, undefined)
    assert.equal(root.dataset.zfArcReady, undefined)
  } finally {
    globalThis.document = prevDoc
    globalThis.window = prevWin
    globalThis.localStorage = prevStorage
    globalThis.MutationObserver = prevObs
  }
})
