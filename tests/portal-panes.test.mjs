import test from 'node:test'
import assert from 'node:assert/strict'
import { skyStyleFor } from '../src/styles/appearance.js'
import { loadBrowserTools } from './browser-fixture.mjs'

const css = skyStyleFor(new Date(2026, 6, 15, 12), true, { backdrop: true, chrome: true })
// Host rules reproduced from portal-shell.css and portal-artwork.css at
// 2e0157dd930767521e3f9ed1a7f61a7b59a0576d. Shell layout defaults model
// the frame/host class backgrounds without assuming an installed Hermes tree.
const host = `
:root { --zf-m-solid: rgb(30,40,50); --zf-m-sheet: rgb(22,25,30); --zf-edge: #555;
  --artwork-panel-noise: linear-gradient(transparent); --artwork-stage-noise: linear-gradient(transparent);
  --artwork-veil: rgba(40,50,60,.8); --portal-sidebar-panel-background: rgba(20,30,40,.8);
  --portal-surface-canvas: rgb(70,80,90); --artwork-paint: linear-gradient(rgb(70,80,90),rgb(70,80,90)); }
[data-zone-pane] { background: rgb(50,60,70); }
.portal-sidebar { background: var(--artwork-panel-noise), var(--portal-sidebar-panel-background); }
[data-narrow-overlay] { background: rgb(50,60,70); }
:root[data-shell='portal'] [data-contrib-shell], :root[data-shell='portal'] [data-overlay-surface][data-page-surface] { background: var(--artwork-paint); background-color: var(--portal-surface-canvas); }
:root[data-shell='portal'] [data-tree-group]:not([data-pane-host],[data-composer-owner],[data-zone-pane='sessions'],[data-zone-pane='files'],[data-zone-pane='review'],[data-zone-pane^='preview-tile']) { background: var(--artwork-stage-noise), linear-gradient(var(--artwork-veil)); }
:root[data-shell='portal'] [data-tree-group][data-zone-pane='sessions'] { background-color: transparent; }
:root[data-shell='portal'] [data-tree-group]:not([data-pane-host],[data-composer-owner]):is([data-zone-pane='files'],[data-zone-pane='review'],[data-zone-pane^='preview-tile']) { background: var(--artwork-panel-noise), linear-gradient(var(--portal-sidebar-panel-background)); }
`
const html = `<html class="dark" data-shell="portal" data-hermes-theme="zephyr-sky" data-zf-chrome="on"><body>
<div data-contrib-shell><nav data-slot="global-nav"></nav><div data-slot="layout-cover"><div data-slot="layout-tree">
<div data-tree-group="s" data-zone-pane="sessions"><div class="portal-sidebar"></div></div>
<div data-tree-group="w" data-zone-pane="workspace"><div data-chat-surface></div></div>
<div data-tree-group="f" data-zone-pane="files"></div><div data-tree-group="r" data-zone-pane="review"></div>
<div data-tree-group="t" data-zone-pane="terminal"></div><div data-tree-group="p" data-zone-pane="preview-tile-1"></div>
</div><div data-tree-group="s" data-pane-host="sessions"><div class="portal-sidebar"></div></div>
<div data-tree-group="f" data-pane-host="files"></div>
<div data-tree-group="t" data-pane-host="terminal"><div data-slot="terminal-instance" style="background-color:var(--ui-terminal-surface-background)"></div></div></div></div>
<div data-narrow-overlay="sessions" data-narrow-overlay-side="left"><div class="portal-sidebar"></div></div>
<div data-narrow-overlay="files" data-narrow-overlay-side="right"></div>
<div data-overlay-surface data-page-surface><div data-glass-raised></div></div></body></html>`
const tools = loadBrowserTools()

test('Portal frames keep chat clear, unify side tint, and mask floating panes', { skip: !tools && 'Playwright and pngjs are not installed' }, async () => {
  const browser = await tools.chromium.launch({ headless: true, ...tools.launchOptions })
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
    await page.setContent(html)
    await page.addStyleTag({ content: host })
    await page.addStyleTag({ content: css })
    const style = selector => page.locator(selector).first().evaluate(el => {
      const s = getComputedStyle(el)
      return { color: s.backgroundColor, image: s.backgroundImage }
    })
    const clear = 'rgba(0, 0, 0, 0)'
    const nav = await style('[data-slot="global-nav"]')
    const side = await style('[data-zone-pane="sessions"]')
    assert.notEqual(nav.color, clear, 'global rail must paint a backing')
    assert.notEqual(side.color, clear, 'sessions frame must paint a backing')
    assert.notEqual(nav.color, side.color, 'rail and side panels have distinct tones')
    const rgba = color => page.evaluate(value => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 1
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = value
      ctx.fillRect(0, 0, 1, 1)
      return [...ctx.getImageData(0, 0, 1, 1).data]
    }, color)
    const railPixel = await rgba(nav.color)
    const sidePixel = await rgba(side.color)
    assert.equal(railPixel[3], 255, 'rail is fully opaque')
    assert.ok(sidePixel[3] >= 115 && sidePixel[3] <= 156, 'docked side frame transmits about half the sky')
    assert.ok(sidePixel.slice(0, 3).every((v, i) => v < railPixel[i]), 'side pigment is darker than rail')
    for (const pane of ['files', 'review', 'terminal', 'preview-tile-1']) {
      assert.deepEqual(await style(`[data-zone-pane="${pane}"]`), side, `${pane} shares the sessions frame tint`)
    }
    for (const selector of ['[data-zone-pane="workspace"]', '[data-chat-surface]', '[data-pane-host="sessions"]', '[data-pane-host="files"]', '[data-pane-host="sessions"] .portal-sidebar']) {
      assert.equal((await style(selector)).color, clear, `${selector} must not cover its underlying frame or sky`)
    }
    const narrow = await style('[data-narrow-overlay="sessions"]')
    assert.equal((await rgba(narrow.color))[3], 255, 'floating sidebar must mask the transcript')
    assert.deepEqual(await style('[data-narrow-overlay="files"]'), narrow)
    assert.equal((await style('[data-narrow-overlay="sessions"] .portal-sidebar')).color, clear)
    assert.deepEqual(await style('[data-slot="terminal-instance"]'), narrow)
    assert.equal((await style('[data-overlay-surface]')).color, nav.color)
    await page.evaluate(() => {
      document.documentElement.dataset.zfArc = '1'
      document.documentElement.dataset.zfArcSide = 'left'
      document.documentElement.dataset.zfArcOpen = '1'
      document.querySelector('[data-zone-pane="sessions"]').setAttribute('data-zf-arc-col', '')
    })
    const arc = await page.locator('[data-zf-arc-col]').evaluate(el => ({ color: getComputedStyle(el).backgroundColor, position: getComputedStyle(el).position }))
    assert.equal(arc.color, narrow.color, 'floating sidebar uses the opaque side pigment')
    assert.equal(arc.position, 'fixed')
    await page.setViewportSize({ width: 500, height: 800 })
    assert.equal((await rgba((await style('[data-narrow-overlay="files"]')).color))[3], 255, 'narrow right overlay remains opaque')
    await page.evaluate(() => { document.documentElement.dataset.hermesTheme = 'native' })
    assert.equal((await style('[data-slot="global-nav"]')).color, clear, 'Zephyr paint yields when a native theme is active')
  } finally { await browser.close() }
})

test('the exposed Portal perimeter shares the rail paint as the sky changes', { skip: !tools?.PNG }, async () => {
  const browser = await tools.chromium.launch({ headless: true, ...tools.launchOptions })
  try {
    const width = 800, height = 300
    const page = await browser.newPage({ viewport: { width, height } })
    await page.setContent('<!doctype html>' + html)
    await page.addStyleTag({ content: host + `
      :root { --portal-radius-frame: 15px; --portal-workspace-inset-end: 6px;
        --portal-workspace-inset-top: 6px; --portal-workspace-inset-bottom: 6px; }
      body { margin: 0; }
      [data-contrib-shell] { position: relative; display: flex; height: 100vh; }
      [data-slot='global-nav'] { width: 80px; }
      [data-slot='layout-cover'] { position: relative; isolation: isolate; flex: 1;
        margin-block: 6px; margin-inline-end: 6px; }
      [data-slot='layout-cover']::before { content: ''; position: absolute; inset: 0;
        z-index: -1; border-radius: var(--portal-radius-frame); pointer-events: none; }
      [data-slot='layout-tree'] { display: flex; height: 100%; overflow: clip; border-radius: var(--portal-radius-frame); }
      [data-zone-pane='sessions'] { width: 160px; }
      [data-zone-pane='workspace'] { flex: 1; }
      [data-pane-host], [data-narrow-overlay], [data-overlay-surface] { display: none; }
    ` })
    await page.addStyleTag({ content: css })
    // The host draws only the handle's pseudo-element during hover or drag.
    const handle = await page.evaluateHandle(() => {
      const nav = document.querySelector('[data-slot="global-nav"]')
      const handle = document.createElement('div')
      handle.className = 'portal-nav-resize-handle'
      nav.appendChild(handle)
      return handle
    })
    await page.addStyleTag({ content: `
      [data-slot='global-nav'] { width: 80.5px; position: relative; }
      .portal-nav-resize-handle { position: absolute; inset-block: 0; inset-inline-end: -3px; width: 6px; z-index: 5; }
      .portal-nav-resize-handle::after { content: ''; position: absolute; inset-block: 8px; inset-inline-start: 2px; width: 2px; }
      [data-dragging] .portal-nav-resize-handle::after { background: rgb(130, 160, 225); }
    ` })
    await handle.evaluate(el => el.parentElement.setAttribute('data-dragging', 'true'))
    const sky = await page.evaluateHandle(() => {
      const sky = document.createElement('div')
      sky.style.cssText = 'position: fixed; inset: 0; z-index: -1;'
      document.body.prepend(sky)
      return sky
    })
    for (const dir of ['ltr', 'rtl']) {
      await page.evaluate(dir => { document.documentElement.dir = dir }, dir)
      let firstRail, firstChats
      for (const color of [[18, 32, 55], [88, 102, 132]]) {
        await sky.evaluate((el, color) => { el.style.background = 'rgb(' + color.join(',') + ')' }, color)
        const { data } = tools.PNG.sync.read(await page.screenshot())
        const pixel = (x, y) => {
          const index = (y * width + (dir === 'ltr' ? x : width - x - 1)) * 4
          return [...data.subarray(index, index + 3)]
        }
        const rail = pixel(40, 150), chats = pixel(140, 150)
        assert.deepEqual(pixel(500, 150), color, 'full sky inside the conversation')
        for (const [x, y] of [[400, 2], [798, 150], [400, 298], [792, 8], [81, 7]]) {
          assert.deepEqual(pixel(x, y), rail, 'matching perimeter at ' + [x, y])
        }
        assert.deepEqual(pixel(80, 150), [130, 160, 225], 'resize feedback is visible on the straight edge')
        assert.deepEqual(pixel(80, 288), rail, 'resize feedback ends before the rounded corner')
        if (firstRail) {
          assert.deepEqual(rail, firstRail, 'opaque rail is independent of sky')
          assert.notDeepEqual(chats, firstChats, 'sky shows through Chats')
        }
        firstRail = rail
        firstChats = chats
      }
    }
    // A routed page covers the tree with a second frame. Its native drop
    // shadow would darken the six-pixel gutter at the rail's trailing edge.
    await page.evaluate(() => { document.documentElement.dir = 'ltr' })
    await page.addStyleTag({ content: `
      :root { --portal-shadow-workspace: 0 8px 12px #0008; }
      [data-overlay-surface] { display: block; position: fixed; inset: 0 0 0 80.5px; padding: 6px 6px 6px 0; }
      [data-glass-raised] { box-sizing: border-box; height: 100%; border: 1px solid #555; border-radius: 15px;
        box-shadow: var(--portal-shadow-workspace); }
    ` })
    const card = page.locator('[data-overlay-surface] [data-glass-raised]')
    assert.deepEqual(await card.evaluate(el => {
      const style = getComputedStyle(el)
      return [style.boxShadow, style.borderBottomWidth, style.borderBottomLeftRadius]
    }), ['none', '1px', '15px'])
  } finally { await browser.close() }
})
