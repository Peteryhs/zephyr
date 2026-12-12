import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { host } from '@hermes/plugin-sdk'

const here = dirname(fileURLToPath(import.meta.url))
const src = readFileSync(join(here, '..', 'plugin.js'), 'utf8').replace(/\r\n/g, '\n')
const probePath = join(here, '.tmp-work-probe.mjs')
writeFileSync(probePath, src + '\nexport { createFocusModeController, createAgentLightController };')
process.on('exit', () => rmSync(probePath, { force: true }))
const { createFocusModeController, createAgentLightController } = await import(new URL('./.tmp-work-probe.mjs', import.meta.url).href)

// Minimal DOM harness that supports attribute/dataset/selector queries used by
// the work summary, ambient agent-state lighting, and focus mode controllers.
const makeMockDom = () => {
  const head = new Map()
  const body = new Map()
  const all = new Set()

  const matchesSel = (el, sel) => {
    for (const part of sel.split(',').map(s => s.trim()).filter(Boolean)) {
      if (part === '*') return true
      let rest = part
      if (rest.startsWith('html')) rest = rest.slice(4)
      if (/^[a-zA-Z0-9_-]+/.test(rest)) {
        const tag = rest.match(/^[a-zA-Z0-9_-]+/)[0]
        if (el.tagName.toLowerCase() !== tag.toLowerCase()) continue
        rest = rest.slice(tag.length)
      }
      let ok = true
      for (const m of rest.matchAll(/\.([a-zA-Z0-9_-]+)/g)) {
        if (!String(el.className || '').split(/\s+/).includes(m[1])) { ok = false; break }
      }
      if (!ok) continue
      for (const m of rest.matchAll(/#([a-zA-Z0-9_-]+)/g)) {
        if (el.id !== m[1]) { ok = false; break }
      }
      if (!ok) continue
      for (const m of rest.matchAll(/\[([^\]=]+)(?:=['"]([^'"]*)['"])?\]/g)) {
        const attr = m[1], val = m[2]
        const cur = el.getAttribute(attr)
        if (val === undefined) { if (cur === null) { ok = false; break } }
        else if (cur !== val) { ok = false; break }
      }
      if (ok) return true
    }
    return false
  }

  const walk = (root, pred, out = []) => {
    for (const c of root.children || []) {
      if (pred(c)) out.push(c)
      walk(c, pred, out)
    }
    return out
  }

  const makeEl = (tag = 'div', attrs = {}, text = '') => {
    const el = {
      tagName: tag.toUpperCase(),
      id: attrs.id || '',
      className: attrs.class || '',
      textContent: text,
      _html: '',
      get innerHTML() { return this._html },
      set innerHTML(v) {
        this._html = String(v)
        this.children = []
        for (const m of this._html.matchAll(/<span class="([^"]+)"[^>]*>/g)) {
          const child = makeEl('span', { class: m[1] })
          child.parentElement = this
          this.children.push(child)
        }
      },
      title: '',
      type: '',
      children: [],
      parentElement: null,
      isConnected: true,
      attrs: { ...attrs },
      dataset: {},
      listeners: new Map(),
      style: {
        setProperty(k, v) { this[k] = v },
        removeProperty(k) { delete this[k] }
      },
      classList: {
        add() {}, remove() {}, toggle() {},
        contains: c => String(el.className || '').split(/\s+/).includes(c)
      },
      setAttribute(k, v) {
        this.attrs[k] = String(v)
        if (k === 'id') this.id = String(v)
        if (k === 'class') this.className = String(v)
        if (k.startsWith('data-')) {
          const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())
          this.dataset[camel] = String(v)
        }
      },
      getAttribute(k) { return k in this.attrs ? this.attrs[k] : null },
      hasAttribute(k) { return k in this.attrs },
      removeAttribute(k) {
        delete this.attrs[k]
        if (k.startsWith('data-')) {
          const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())
          delete this.dataset[camel]
        }
      },
      matches(sel) {
        if (sel.includes(' ')) return false
        return matchesSel(this, sel)
      },
      closest(sel) {
        for (let cur = this; cur; cur = cur.parentElement) {
          for (const part of sel.split(',').map(s => s.trim())) {
            if (!part.includes(' ') && matchesSel(cur, part)) return cur
          }
        }
        return null
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null },
      querySelectorAll(sel) {
        const parts = sel.split(',').map(s => s.trim()).filter(Boolean)
        return walk(this, node => parts.some(part => {
          if (part.includes(' ')) {
            const tokens = part.split(/\s+/)
            const last = tokens[tokens.length - 1]
            if (!matchesSel(node, last)) return false
            // verify ancestor chain matches remaining tokens in reverse
            let cur = node.parentElement
            for (let i = tokens.length - 2; i >= 0; i--) {
              while (cur && !matchesSel(cur, tokens[i])) cur = cur.parentElement
              if (!cur) return false
              cur = cur.parentElement
            }
            return true
          }
          return matchesSel(node, part)
        }))
      },
      appendChild(c) {
        c.parentElement = this
        this.children.push(c)
        all.add(c)
        if (this === doc.head && c.id) head.set(c.id, c)
        if (this === doc.body && c.id) body.set(c.id, c)
        return c
      },
      insertBefore(c, ref) {
        c.parentElement = this
        const idx = ref ? this.children.indexOf(ref) : -1
        if (idx >= 0) this.children.splice(idx, 0, c)
        else this.children.unshift(c)
        all.add(c)
        return c
      },
      remove() {
        if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(x => x !== this)
        if (this.id) { head.delete(this.id); body.delete(this.id) }
        this.isConnected = false
      },
      addEventListener(t, fn) {
        const arr = this.listeners.get(t) || []
        arr.push(fn)
        this.listeners.set(t, arr)
      },
      removeEventListener(t, fn) {
        const arr = this.listeners.get(t) || []
        this.listeners.set(t, arr.filter(x => x !== fn))
      },
      click() {
        for (const fn of this.listeners.get('click') || []) fn({ preventDefault() {}, stopPropagation() {} })
      },
      compareDocumentPosition(other) {
        const order = walk(doc.body, () => true)
        const a = order.indexOf(this), b = order.indexOf(other)
        if (a < 0 || b < 0) return 0
        if (this.querySelectorAll('*').includes(other)) return 16 | 4
        return a < b ? 4 : 2
      },
      get firstChild() { return this.children[0] || null },
      get lastElementChild() { return this.children[this.children.length - 1] || null }
    }
    for (const [k, v] of Object.entries(attrs)) {
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())
        el.dataset[camel] = String(v)
      }
    }
    return el
  }

  const documentElement = makeEl('html')
  const headEl = makeEl('head')
  const bodyEl = makeEl('body')
  const doc = {
    hidden: false,
    documentElement,
    head: headEl,
    body: bodyEl,
    createElement: tag => makeEl(tag),
    getElementById: id => head.get(id) || body.get(id) || null,
    querySelector: sel => bodyEl.querySelector(sel),
    querySelectorAll: sel => bodyEl.querySelectorAll(sel),
    createTreeWalker(root) {
      const nodes = []
      const collect = el => {
        if (el.textContent && el.children.length === 0) nodes.push({ nodeValue: el.textContent, parentElement: el })
        for (const c of el.children) collect(c)
      }
      collect(root)
      let i = -1
      return { nextNode: () => nodes[++i] || null }
    },
    addEventListener() {},
    removeEventListener() {}
  }
  return { doc, makeEl, head, body, documentElement }
}

const slice = (from, to) => {
  const start = src.indexOf(from)
  assert.ok(start >= 0, `${from} not found`)
  const end = src.indexOf(to, start)
  assert.ok(end > start, `${to} not found after ${from}`)
  return src.slice(start, end)
}

test('parallel Classic work fold and prompt-hash timers are retired while legacy storage keys stay intact for rollback', () => {
  assert.doesNotMatch(src, /zephyr-work-summary/)
  assert.doesNotMatch(src, /savedStarts/)
  assert.doesNotMatch(src, /processTurn/)
  // Legacy keys collapseWork/turnTimes/liveStarts are never erased by migration so old Zephyr can roll back.
  assert.match(src, /collapseWork: 'collapseWork'/)
  assert.doesNotMatch(src, /storage\.set\([^\n]*['"](turnTimes|liveStarts)['"]/)
})

test('ambient agent-state lighting uses one-shot animations and mirrors active/background states cleanly', () => {
  const motionStart = src.indexOf('const MOTION_CSS')
  const motionEnd = src.indexOf('].join', motionStart)
  const motionCss = src.slice(motionStart, motionEnd)

  assert.match(motionCss, /\[data-zf-agent='working'\]/)
  assert.match(motionCss, /\[data-zf-agent='attention'\]/)
  assert.match(motionCss, /\[data-zf-agent-settled='true'\]/)
  assert.match(motionCss, /@keyframes zf-agent-settle/)
  assert.match(motionCss, /animation:\s*zf-agent-settle\s+var\(--zf-t-3\)\s+var\(--zf-ease-out\)\s+1\s+both/)
  assert.doesNotMatch(motionCss, /infinite/i, 'ambient lighting must never spin an infinite animation over translucent glass')
  for (const state of ['working', 'attention', 'done']) {
    assert.match(motionCss, new RegExp(`\\[data-zf-tab-state='${state}'\\]`))
  }
  assert.match(src, /skyFrameHooks\.add\(stepBreath\)/)
  assert.match(src, /skyFrameHooks\.delete\(stepBreath\)/)
})

test('focus mode uses unassigned defaults:[], supports Portal pane-tab lights, hides chrome in MOTION_CSS, and cleans up on dispose', () => {
  assert.match(src, /id:\s*'zephyr\.focusMode'[\s\S]*?defaults:\s*\[\]/)
  assert.doesNotMatch(src, /mod\+\./)
  assert.match(src, /html\[data-shell='portal'\]\[data-zf-focus='on'\] :is\(\[data-zone-pane='sessions'\], \[data-slot='portal-status-bar'\]/)
  assert.match(src, /html\[data-zf-focus='on'\]|html\[data-shell='portal'\]\[data-zf-focus='on'\]/)
  assert.match(src, /#zf-focus-pill/)
  assert.match(src, /label:\s*'Ambient status lights'/)

  const prevDoc = globalThis.document
  const prevWin = globalThis.window
  const { doc, makeEl } = makeMockDom()
  globalThis.document = doc
  globalThis.window = { setTimeout, clearTimeout }

  const surface = makeEl('div', { 'data-chat-surface': 'true' })
  doc.body.appendChild(surface)
  // Portal tabs carry BOTH data-tree-tab and data-slot="pane-tab"; ambient light must NOT skip them!
  const tabA = makeEl('div', { role: 'tab', 'data-tree-tab': 'workspace', 'data-slot': 'pane-tab', 'aria-selected': 'true' })
  const tabB = makeEl('div', { role: 'tab', 'data-tree-tab': 'session-tile:s2', 'data-slot': 'pane-tab', 'aria-selected': 'false' })
  doc.body.appendChild(tabA); doc.body.appendChild(tabB)

  try {
    host.state.focusedSessionId.set('s1')
    host.state.focusedStoredSessionId.set('s1')
    host.state.busy.set(true)
    host.state.busyBySession.set({ s1: true, s2: true })

    const atom = v => ({ get: () => v, set: x => { v = x } })
    const agentCtl = createAgentLightController({
      agentLight: atom(true),
      motion: atom(true),
      reducedMotion: () => false,
      isDisposed: () => false,
    })
    agentCtl.apply(true)
    assert.equal(surface.getAttribute('data-zf-agent'), 'working')
    assert.equal(tabA.getAttribute('data-zf-tab-state'), 'working')
    assert.equal(tabB.getAttribute('data-zf-tab-state'), 'working')

    // Approval card distinguishes attention state without blocking interaction
    const approval = makeEl('div', { 'data-slot': 'tool-approval-card' })
    surface.appendChild(approval)
    agentCtl.sync()
    assert.equal(surface.getAttribute('data-zf-agent'), 'attention')
    approval.remove()

    // Background tab finishes -> transitions to done; active tab settles
    host.state.busy.set(false)
    host.state.busyBySession.set({})
    agentCtl.sync()
    assert.equal(surface.getAttribute('data-zf-agent'), null)
    assert.equal(surface.getAttribute('data-zf-agent-settled'), 'true')
    assert.equal(tabB.getAttribute('data-zf-tab-state'), 'done')

    // Focus mode controller: unassigned default, Escape exit, dialog guard, and clean dispose
    const registered = []
    const focusCtl = createFocusModeController({
      ctx: { register: r => registered.push(r) },
      atom,
      onToggleChange: () => {},
      isDisposed: () => false,
    })
    assert.deepEqual(registered.find(r => r.id === 'keybind.focusMode').data.defaults, [])
    assert.equal(doc.documentElement.dataset.zfFocus, undefined)
    focusCtl.toggleFocus()
    assert.equal(doc.documentElement.dataset.zfFocus, 'on')
    const pill = doc.getElementById('zf-focus-pill')
    assert.ok(pill)
    pill.click()
    assert.equal(doc.documentElement.dataset.zfFocus, undefined)
    focusCtl.toggleFocus()
    focusCtl.dispose()
    assert.equal(doc.documentElement.dataset.zfFocus, undefined)
    assert.equal(doc.getElementById('zf-focus-pill'), null)
    agentCtl.dispose()
  } finally {
    host.state.busy.set(false)
    host.state.busyBySession.set({})
    globalThis.document = prevDoc
    globalThis.window = prevWin
  }
})
