import test from 'node:test'
import assert from 'node:assert/strict'
import { loadBrowserTools } from './browser-fixture.mjs'
import { PAST_EXCHANGES_CSS, observePastExchangeEdges } from '../src/styles/past-exchanges.js'

test('real scroll boundaries fade independently without covering the pinned prompt', async t => {
  const tools = loadBrowserTools()
  if (!tools?.PNG) return t.skip('Playwright, pngjs or Chromium unavailable')
  const browser = await tools.chromium.launch({ headless: true, ...tools.launchOptions })
  try {
    const page = await browser.newPage({ viewport: { width: 640, height: 400 }, deviceScaleFactor: 1 })
    await page.setContent(`<!doctype html><html data-shell="portal" data-zf-chrome="on" data-hermes-theme="zephyr-sky"><head><style>
      html,body { margin:0; background:rgb(20,40,60) } .pane { position:absolute; top:60px; width:200px; height:180px }
      #a {left:20px} #b {left:260px} [data-slot=aui_thread-viewport] {height:180px;overflow:auto;scrollbar-width:none}
      .row {height:480px;background:white} .sticky {position:sticky;top:0;float:right;width:80px;height:40px;background:rgb(255,0,0)}
      .head,.composer {position:absolute;left:0;width:500px;height:20px;background:rgb(0,255,0)} .head {top:20px}.composer {top:260px}
      ${PAST_EXCHANGES_CSS}</style></head><body><div class="head"></div><div class="composer"></div>
      <div id="a" class="pane" data-chat-surface><div data-slot="aui_thread-viewport"><div data-slot="aui_thread-content"><div class="row" data-slot="aui_message-group" style="content-visibility:auto;contain-intrinsic-size:auto 480px"></div></div></div><div data-slot="aui_sticky-prompt-edge"></div></div>
      <div id="b" class="pane" data-chat-surface><div data-slot="aui_thread-viewport"><div data-slot="aui_thread-content"><div class="row" data-slot="aui_message-group"><div class="sticky" data-slot="aui_user-message-root"></div></div></div></div><div data-slot="aui_sticky-prompt-edge"></div></div></body></html>`)
    const sample = async () => {
      const png = tools.PNG.sync.read(await page.screenshot())
      return (x, y) => [...png.data.slice((y * png.width + x) * 4, (y * png.width + x) * 4 + 3)]
    }
    const before = await sample()
    await page.addScriptTag({ content: `const ZF_FADE_VIEWPORT = "[data-slot='aui_thread-viewport']"; const ZF_FADE_EDGE = "[data-slot='aui_sticky-prompt-edge']"; window.stopFade = (${observePastExchangeEdges.toString()})();` })
    assert.equal(await page.locator('#a [data-slot=aui_thread-viewport]').getAttribute('data-zf-scrolled'), null)
    assert.deepEqual((await sample())(30, 62), before(30, 62))
    await page.evaluate(() => {
      document.querySelector('#a [data-slot=aui_thread-viewport]').scrollTop = 50
      document.querySelector('#b [data-slot=aui_thread-viewport]').scrollTop = 50
      const edge = document.querySelector('#b [data-slot=aui_sticky-prompt-edge]')
      edge.style.setProperty('--sticky-prompt-edge', '40')
      edge.setAttribute('data-sticky-prompt-edge', '')
    })
    await page.waitForFunction(() => document.querySelector('#a [data-slot=aui_thread-viewport]').hasAttribute('data-zf-scrolled') && document.querySelector('#b [data-slot=aui_thread-viewport]').hasAttribute('data-zf-prompt-edge'))
    const after = await sample()
    assert.ok(after(30, 62)[0] < before(30, 62)[0] - 100, 'ordinary top fades onto sky')
    assert.ok(after(30, 74)[0] > after(30, 64)[0], 'ordinary gradient increases downward')
    assert.deepEqual(after(30, 85), before(30, 85), 'ordinary content below ramp stays whole')
    assert.deepEqual(after(430, 70), before(430, 70), 'sticky prompt stays opaque')
    assert.ok(after(270, 102)[0] < before(270, 102)[0] - 100, 'reply just below prompt fades')
    assert.ok(after(270, 130)[0] > after(270, 105)[0], 'pinned gradient increases downward')
    assert.deepEqual(after(10, 25), before(10, 25), 'header is outside mask')
    assert.deepEqual(after(10, 265), before(10, 265), 'composer is outside mask')
    await page.evaluate(() => { document.documentElement.dataset.hermesTheme = 'nous' })
    assert.equal(await page.locator('#b [data-slot=aui_thread-viewport]').evaluate(el => getComputedStyle(el).maskImage), 'none')
    await page.evaluate(() => { document.documentElement.dataset.hermesTheme = 'zephyr-sky' })
    await page.emulateMedia({ contrast: 'more' })
    assert.equal(await page.locator('#b [data-slot=aui_thread-viewport]').evaluate(el => getComputedStyle(el).maskImage), 'none')
    await page.emulateMedia({ contrast: 'no-preference', forcedColors: 'active' })
    assert.equal(await page.locator('#a [data-slot=aui_thread-viewport]').evaluate(el => getComputedStyle(el).maskImage), 'none')
    await page.emulateMedia({ forcedColors: 'none' })
    await page.evaluate(() => { document.querySelector('#a [data-slot=aui_thread-viewport]').scrollTop = 0 })
    await page.waitForFunction(() => !document.querySelector('#a [data-slot=aui_thread-viewport]').hasAttribute('data-zf-scrolled'))
    assert.equal(await page.locator('#a [data-slot=aui_thread-viewport]').evaluate(el => getComputedStyle(el).maskImage), 'none')
    await page.evaluate(() => { document.querySelector('#b .row').setAttribute('data-sticky-prompt-clip', ''); document.querySelector('#b [data-slot=aui_sticky-prompt-edge]').removeAttribute('data-sticky-prompt-edge') })
    await page.waitForFunction(() => !document.querySelector('#b [data-slot=aui_thread-viewport]').hasAttribute('data-zf-prompt-edge'))
    assert.equal(await page.locator('#b [data-slot=aui_thread-viewport]').evaluate(el => getComputedStyle(el).maskImage), 'none', 'host clip preserves prompt when no edge is published')
    await page.evaluate(() => {
      const pane = document.createElement('div')
      pane.id = 'late'
      pane.innerHTML = `<div data-slot="aui_thread-viewport" style="height:20px;overflow:auto"><div style="height:100px"></div></div><div data-slot="aui_sticky-prompt-edge"></div>`
      document.body.appendChild(pane)
    })
    await page.waitForTimeout(20)
    await page.evaluate(() => {
      const edge = document.querySelector('#late [data-slot=aui_sticky-prompt-edge]')
      edge.style.setProperty('--sticky-prompt-edge', '8')
      edge.setAttribute('data-sticky-prompt-edge', '')
    })
    await page.waitForFunction(() => document.querySelector('#late [data-slot=aui_thread-viewport]').hasAttribute('data-zf-prompt-edge'))
    await page.evaluate(() => window.stopFade())
    assert.equal(await page.locator('#b [data-slot=aui_thread-viewport]').getAttribute('data-zf-prompt-edge'), null)
    assert.equal(await page.locator('#late [data-slot=aui_thread-viewport]').getAttribute('data-zf-prompt-edge'), null)
  } finally { await browser.close() }
})

test('real Chromium respects virtualized turns, pane isolation, focus and accessibility', async t => {
  const browserTools = loadBrowserTools()
  if (!browserTools) return t.skip('Playwright and pngjs are unavailable')
  const { chromium, launchOptions } = browserTools
  const browser = await chromium.launch({ headless: true, ...launchOptions })
  try {
    const page = await browser.newPage()
    const turn = (id, virtual = false) => `<div data-slot="aui_message-group" style="${virtual ? 'content-visibility:auto;contain-intrinsic-size:auto 600px' : ''}"><div id="${id}" data-slot="aui_turn-pair"><button>Read ${id}</button></div></div>`
    await page.setContent(`<!doctype html><html data-shell="portal" data-zf-chrome="on" data-hermes-theme="zephyr-sky"><head><style>${PAST_EXCHANGES_CSS}</style></head><body>
      <div data-chat-surface><div data-slot="aui_thread-viewport"><div data-slot="aui_thread-content">${turn('old', true)}<div data-slot="aui_message-group">notice</div>${turn('latest')}</div></div></div>
      <div data-chat-surface><div data-slot="aui_thread-viewport"><div data-slot="aui_thread-content">${turn('only')}</div></div></div></body></html>`)
    await page.addStyleTag({ content: '* { transition-duration: 0s !important }' })
    const opacity = id => page.locator(`#${id}`).evaluate(el => getComputedStyle(el).opacity)
    assert.equal(await opacity('old'), '0.86')
    assert.equal(await opacity('latest'), '1')
    assert.equal(await opacity('only'), '1')
    assert.equal(await page.locator('#old').evaluate(el => getComputedStyle(el.parentElement).contentVisibility), 'auto')
    await page.locator('#old button').hover()
    assert.equal(await opacity('old'), '1')
    await page.mouse.move(1000, 700)
    await page.locator('#old button').focus()
    assert.equal(await opacity('old'), '1')
    await page.locator('#old button').blur()
    await page.emulateMedia({ contrast: 'more' })
    assert.equal(await opacity('old'), '1')
    await page.emulateMedia({ contrast: 'no-preference', forcedColors: 'active' })
    assert.equal(await opacity('old'), '1')
    await page.emulateMedia({ forcedColors: 'none', reducedMotion: 'reduce' })
    assert.equal(await page.locator('#old').evaluate(el => getComputedStyle(el).transitionProperty), 'none')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.evaluate(() => { document.documentElement.dataset.hermesTheme = 'nous' })
    assert.equal(await opacity('old'), '1')
    await page.evaluate(() => { document.documentElement.dataset.hermesTheme = 'zephyr-sky'; delete document.documentElement.dataset.zfChrome })
    assert.equal(await opacity('old'), '1')
    await page.evaluate(() => { document.documentElement.dataset.zfChrome = 'on'; document.documentElement.dataset.shell = 'classic' })
    assert.equal(await opacity('old'), '1')
    await page.evaluate(() => { document.documentElement.dataset.shell = 'portal'; document.querySelector('#latest').parentElement.remove() })
    assert.equal(await opacity('old'), '1')
  } finally { await browser.close() }
})

test('measured overcast foreground retains at least 4.5 contrast at the chosen opacity', () => {
  const luminance = rgb => rgb.map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0)
  const ink = [250, 251, 253], ground = [96, 102, 102], alpha = 0.86
  const mixed = ink.map((v, i) => v * alpha + ground[i] * (1 - alpha))
  assert.ok((luminance(mixed) + 0.05) / (luminance(ground) + 0.05) >= 4.5)
})
