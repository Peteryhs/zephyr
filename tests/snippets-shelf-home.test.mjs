import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, rmSync } from 'node:fs'
import { host, atom } from '@hermes/plugin-sdk'

const pluginSource = readFileSync(new URL('../plugin.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const probeUrl = new URL('./.tmp-snippets-home-probe.mjs', import.meta.url)
writeFileSync(
  probeUrl,
  pluginSource +
    '\nexport { createSnippetsController, createHomeController, SnippetCard, RECENTS, ZEPHYR_DND_MIME, getActiveDragPayload, setActiveDragPayload };'
)
process.on('exit', () => rmSync(probeUrl, { force: true }))
const {
  createSnippetsController,
  createHomeController,
  SnippetCard,
  ZEPHYR_DND_MIME,
} = await import(probeUrl.href)

const walkNodes = n => {
  if (!n) return []
  if (Array.isArray(n)) return n.flatMap(walkNodes)
  if (typeof n !== 'object') return []
  if (n.type === SnippetCard) return walkNodes(n.type(n.props))
  return [n, ...walkNodes(n.props?.children), ...walkNodes(n.props?.action)]
}

const makeStoreCtx = (initial = {}, extra = {}) => {
  const store = structuredClone(initial)
  const registered = []
  return {
    store,
    registered,
    ctx: {
      storage: {
        get: (k, f) => (k in store ? store[k] : f),
        set: (k, v) => { store[k] = structuredClone(v) },
      },
      register: item => registered.push(item),
      ...extra,
    },
  }
}

test('createSnippetsController registers ::snippet directive, dockable panes hideOnly contribution (not PANES_AREA), and palette action', () => {
  assert.doesNotMatch(pluginSource, /PANES_AREA/)
  const { registered, ctx } = makeStoreCtx()
  const ctl = createSnippetsController({ ctx, atom, library: atom(true), isDisposed: () => false })
  try {
    const dir = registered.find(r => r.area === 'transcript.directives')
    assert.ok(dir && dir.data.name === 'snippet')
    const pane = registered.find(r => r.area === 'panes')
    assert.ok(pane && pane.data.hideOnly === true && pane.data.placement === 'right')
    const pal = registered.find(r => r.id === 'palette.snippets')
    assert.ok(pal)

    // Render SnippetCard for plain and accent, missing title, and long wrapping text
    const cardTree = dir.data.render({
      attrs: { value: '412 KB', note: 'gzip', tone: 'accent', title: '' },
      sessionId: 'chat-77',
    })
    const els = walkNodes(cardTree)
    assert.ok(els.some(e => e.props?.['data-tone'] === 'accent'))
    assert.ok(els.some(e => e.props?.children === '412 KB'))
    // Click pin button -> persists in pins without title/empty junk
    const pinBtn = els.find(e => e.props?.['aria-label'] === 'Pin to Snippets')
    assert.ok(pinBtn)
    pinBtn.props.onClick({ stopPropagation() {} })
    assert.equal(ctl.pins.get().length, 1)
    assert.equal(ctl.pins.get()[0].value, '412 KB')
  } finally {
    ctl.dispose()
  }
})

test('preview drawer steps across pins, closes on Escape/outside, and restores trigger focus', () => {
  const prevDoc = globalThis.document
  const created = []
  const docListeners = {}
  const makeEl = tag => {
    const el = {
      tagName: tag.toUpperCase(),
      id: '',
      className: '',
      textContent: '',
      children: [],
      style: {},
      listeners: {},
      attributes: {},
      focused: false,
      setAttribute(k, v) { this.attributes[k] = String(v); if (k === 'id') this.id = String(v) },
      getAttribute(k) { return this.attributes[k] ?? null },
      append(...nodes) { for (const n of nodes) { n.parentElement = this; this.children.push(n) } },
      replaceChildren(...nodes) { this.children = []; this.append(...nodes) },
      appendChild(n) { n.parentElement = this; this.children.push(n); return n },
      addEventListener(t, fn) { (this.listeners[t] ||= []).push(fn) },
      focus() { this.focused = true },
      contains(target) { return target === this || this.children.some(c => c.contains?.(target)) },
      remove() { this.removed = true },
    }
    return el
  }
  const body = makeEl('body')
  body.appendChild = node => { created.push(node); return node }
  globalThis.document = {
    body,
    head: makeEl('head'),
    getElementById: () => null,
    createElement: makeEl,
    addEventListener: (t, fn) => { (docListeners[t] ||= []).push(fn) },
    removeEventListener: (t, fn) => { docListeners[t] = (docListeners[t] || []).filter(f => f !== fn) },
  }

  const { ctx } = makeStoreCtx({
    pins: [
      { id: '1', title: 'First', value: 'Val 1' },
      { id: '2', title: 'Second', value: 'Val 2' },
    ],
  })
  const ctl = createSnippetsController({ ctx, atom, library: atom(true), isDisposed: () => false })
  try {
    let focusRestored = false
    const trigger = { isConnected: true, focus() { focusRestored = true } }
    ctl.openPreview(ctl.pins.get(), 0, trigger)
    assert.equal(ctl.previewState.get().open, true)
    assert.equal(ctl.previewState.get().index, 0)

    // ArrowRight steps to index 1
    docListeners.keydown.forEach(fn => fn({ key: 'ArrowRight', preventDefault() {} }))
    assert.equal(ctl.previewState.get().index, 1)

    // Escape closes and restores focus
    docListeners.keydown.forEach(fn => fn({ key: 'Escape', preventDefault() {} }))
    assert.equal(ctl.previewState.get().open, false)
    assert.equal(focusRestored, true)

    // Outside pointerdown closes too
    ctl.openPreview(ctl.pins.get(), 0, trigger)
    assert.equal(ctl.previewState.get().open, true)
    docListeners.pointerdown.forEach(fn => fn({ target: makeEl('div') }))
    assert.equal(ctl.previewState.get().open, false)
  } finally {
    ctl.dispose()
    globalThis.document = prevDoc
  }
})

test('attachEntries targets host.composer.insertText without sending, and falls back cleanly to clipboard', async () => {
  const prevComp = host.composer
  const prevNav = globalThis.navigator
  const calls = []
  let copied = ''
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { clipboard: { writeText: async txt => { copied = txt } } },
  })
  const { ctx } = makeStoreCtx()
  const ctl = createSnippetsController({ ctx, atom, library: atom(true), isDisposed: () => false })
  try {
    host.composer = {
      insertText: async (sid, text, opts) => {
        calls.push({ sid, text, opts })
        return true
      },
    }
    const ok = await ctl.attachEntries([{ title: 'SHA', value: 'deadbeef' }], 'sess-42')
    assert.equal(ok, true)
    assert.equal(calls.length, 1)
    assert.equal(calls[0].sid, 'sess-42')
    assert.equal(calls[0].opts.mode, 'block')
    assert.match(calls[0].text, /\*\*SHA\*\*[\s\S]*deadbeef/)

    // Fallback when insertText returns false
    host.composer = { insertText: async () => false }
    const fallbackOk = await ctl.attachEntries([{ title: 'Token', value: '99' }], 'sess-42')
    assert.equal(fallbackOk, false)
    assert.match(copied, /Token/)
    assert.match(ctl.attachFeedback.get(), /copied snippet to clipboard/i)
  } finally {
    host.composer = prevComp
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: prevNav })
    ctl.dispose()
  }
})

test('shelf mutations, DnD drops, width clamping, drag-off removal, and third-party status recovery work cleanly', () => {
  const { store, ctx } = makeStoreCtx({ statusPins: [{ key: 'ext:plugin-foo', label: 'Build Queue' }] })
  const ctl = createSnippetsController({ ctx, atom, library: atom(true), isDisposed: () => false })
  try {
    assert.equal(ctl.pins.get().length, 0)
    // Add shelf-only tiles (independent of pinned library!)
    for (let i = 1; i <= 5; i += 1) {
      ctl.shelfAdd('above', { type: 'snip', id: `s${i}`, entry: { id: `s${i}`, title: `T${i}`, value: `V${i}` } })
    }
    assert.equal(ctl.shelf.get().above.length, 4, 'capped at 4 tiles per group')
    assert.equal(ctl.pins.get().length, 0, 'shelf stays independent of pinned library')

    // Reorder + move between above and below + width clamp
    ctl.shelfReorderStep('above', 0, 1)
    assert.equal(ctl.shelf.get().above[1].entry.id, 's1')
    ctl.shelfMove('above', 1, 'below', 0)
    assert.equal(ctl.shelf.get().above.length, 3)
    assert.equal(ctl.shelf.get().below.length, 1)
    ctl.shelfSetWidth('below', 0, 9999)
    assert.equal(ctl.shelf.get().below[0].w, 640)
    ctl.shelfWidthStep('below', 0, -40)
    assert.equal(ctl.shelf.get().below[0].w, 600)
    ctl.shelfSetWidth('below', 0, null)
    assert.equal('w' in ctl.shelf.get().below[0], false)

    // DnD add from pane + DnD cross-slot move + drag-off removal
    const payload = { kind: 'status', key: 'gateway', label: 'Gateway' }
    const dropped = ctl.handleShelfDrop(
      {
        preventDefault() {},
        dataTransfer: { getData: mime => (mime === ZEPHYR_DND_MIME ? JSON.stringify(payload) : '') },
      },
      'below'
    )
    assert.equal(dropped, true)
    assert.equal(ctl.shelf.get().below.at(-1).key, 'gateway')

    ctl.handleTileDropOutside({ dataTransfer: { dropEffect: 'none' } }, 'below', 1)
    assert.equal(ctl.shelf.get().below.length, 1)

    // Legacy statusPins recovery row removal
    assert.equal(ctl.statusPins.get().length, 1)
    ctl.removeStatusPin('ext:plugin-foo')
    assert.equal(ctl.statusPins.get().length, 0)
    assert.deepEqual(store.statusPins, [])
  } finally {
    ctl.dispose()
  }
})

test('createHomeController isolates recents by connection+profile, discards stale fetches, caps at 3, and honors scoped reset', async () => {
  const prevConn = host.state.connectionId.get()
  const prevProf = host.state.profile.get()
  const prevList = host.listPersistedSessions

  const responses = new Map()
  let pendingResolve = null
  host.listPersistedSessions = async arg => {
    const connectionId = arg?.connectionId || 'local'
    const profile = arg?.profile || 'default'
    const key = `${connectionId}::${profile}`
    if (key === 'connA::work') {
      return new Promise(resolve => { pendingResolve = resolve })
    }
    return { sessions: responses.get(key) || [] }
  }

  const mkSession = (id, title, hrsAgo, msgs = 10, userTurns = 4) => ({
    id,
    title,
    last_active: Math.floor((Date.now() - hrsAgo * 3600_000) / 1000),
    message_count: msgs,
    user_turn_count: userTurns,
  })
  responses.set('connB::personal', [
    mkSession('b1', 'Shared Title', 2),
    mkSession('b2', 'Second', 4),
    mkSession('b3', 'Third', 6),
    mkSession('b4', 'Fourth', 8),
  ])

  const { store, ctx } = makeStoreCtx({
    recentsByScope: {
      'connA::work': { a1: { count: 5, turns: 12, last: Date.now() - 3600_000, days: ['2026-12-09'] } },
      'connB::personal': { b1: { count: 3, turns: 8, last: Date.now() - 7200_000, days: ['2026-12-10'] } },
    },
  })
  const snips = createSnippetsController({ ctx, atom, library: atom(true), isDisposed: () => false })
  const homeCtl = createHomeController({
    ctx,
    atom,
    homeOn: atom(true),
    homeCard: atom('matte'),
    snippets: snips,
    isDisposed: () => false,
  })

  try {
    host.state.connectionId.set('connA')
    host.state.profile.set('work')
    const staleFetch = homeCtl.refresh()

    // User switches to connB::personal before connA fetch finishes
    host.state.connectionId.set('connB')
    host.state.profile.set('personal')
    await homeCtl.refresh()

    // Resolve stale connA fetch now -> must NOT overwrite connB::personal or mix data
    pendingResolve?.({ sessions: [mkSession('a1', 'Shared Title', 1)] })
    await staleFetch

    const pickedB = homeCtl.chooseForScope('connB::personal')
    assert.equal(pickedB.length, 3, 'suggestions capped at 3 cards')
    assert.ok(pickedB.every(p => p.id.startsWith('b')), 'connB suggestions must never contain connA sessions')

    // Scoped reset clears ONLY active scope connB::personal
    homeCtl.reset(false)
    assert.deepEqual(store.recentsByScope['connB::personal'], undefined)
    assert.ok(store.recentsByScope['connA::work'].a1, 'unrelated profile history stays intact')
  } finally {
    host.listPersistedSessions = prevList
    host.state.connectionId.set(prevConn)
    host.state.profile.set(prevProf)
    homeCtl.dispose()
    snips.dispose()
  }
})
