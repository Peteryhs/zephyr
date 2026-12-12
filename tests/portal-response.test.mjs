import test from 'node:test'
import assert from 'node:assert/strict'
import { skyStyleFor } from '../src/styles/appearance.js'
import { loadBrowserTools } from './browser-fixture.mjs'

const tools = loadBrowserTools()

test('the complete orbit fits inside both clipped Portal message wrappers', { skip: !tools?.PNG }, async () => {
  const browser = await tools.chromium.launch({ ...tools.launchOptions, args: ['--no-sandbox'] })
  try {
    const page = await browser.newPage({ viewport: { width: 160, height: 400 }, deviceScaleFactor: 1.75, reducedMotion: 'no-preference' })
    // Portal sets --message-text-indent to zero. Both message wrappers clip,
    // and the timer's leading-none supplies no extra space above or below.
    const message = `<div data-slot="aui_assistant-message-root">
      <div data-slot="aui_assistant-message-content">
        <div data-slot="aui_response-loading" data-conversation-scaffold role="status">
          <span class="dither" aria-hidden="true"></span>
          <span data-slot="activity-timer">4s</span>
        </div>
      </div>
    </div>`
    await page.setContent(`<!doctype html><html class="dark" data-shell="portal" data-hermes-theme="zephyr-sky">
      <style>
        body { background: #151923; margin: 16px }
        [data-slot=aui_assistant-message-root] { display: flex; flex-direction: column; margin-bottom: 16px }
        [data-slot=aui_assistant-message-root], [data-slot=aui_assistant-message-content] { overflow: hidden }
        [role=status] { display: flex; align-items: center; gap: 8px; line-height: 1 }
      </style><div data-chat-surface>${message.repeat(8)}</div></html>`)
    await page.addStyleTag({ content: skyStyleFor(new Date(), false, { backdrop: false }) })
    const phases = await page.locator('.dither').evaluateAll(nodes => nodes.map((el, i) => {
      const animations = el.getAnimations({ subtree: true })
      for (const animation of animations) {
        animation.pause()
        animation.currentTime = animation.effect.getTiming().duration * i / nodes.length
      }
      return getComputedStyle(el, '::after').transform
    }))
    assert.equal(new Set(phases).size, 8)
    const bounds = await page.locator('[role=status]').evaluateAll(rows => rows.map(el => {
      const { left, top, right, bottom } = el.getBoundingClientRect()
      return [left, top, right, bottom].map(v => Math.round(v * devicePixelRatio))
    }))
    const clipped = tools.PNG.sync.read(await page.screenshot())
    await page.addStyleTag({ content: '[data-slot=aui_assistant-message-root], [data-slot=aui_assistant-message-content] { overflow: visible }' })
    const full = tools.PNG.sync.read(await page.screenshot())
    // Removing the clips changes antialiasing inside the layer. Only new pixels
    // outside the row mean visible parts of the animation were lost.
    for (let y = 0; y < full.height; y++) {
      const row = bounds.find(([, top, , bottom]) => y >= top && y < bottom)
      for (let x = 0; x < full.width; x++) {
        if (row && x >= row[0] && x < row[2]) continue
        const i = (y * full.width + x) * 4
        if (full.data.readUInt32LE(i) !== clipped.data.readUInt32LE(i)) assert.fail(`Orbit clipped at ${x}, ${y}`)
      }
    }
  } finally { await browser.close() }
})

test('Portal response orbit follows the native wait row and leaves other activity alone', { skip: !tools }, async () => {
  const browser = await tools.chromium.launch({ ...tools.launchOptions, args: ['--no-sandbox'] })
  try {
    const page = await browser.newPage()
    await page.setContent(`<!doctype html>
      <html class="dark" data-shell="portal" data-hermes-theme="zephyr-sky">
      <style>
        [role=status] { display: flex; align-items: center; gap: 8px }
        .dither { width: 12px; height: 12px; background: repeating-conic-gradient(blue, transparent) }
        .aui-wait-glyph-cell { display: grid; width: 1rem; height: 1rem }
        [data-slot=activity-timer] { color: blue; font-size: .56rem }
      </style>
      <div data-chat-surface>
        <div data-slot="aui_response-loading" data-conversation-scaffold role="status" aria-live="polite" aria-label="Loading response">
          <span class="dither" aria-hidden="true"></span>
          <span data-slot="activity-timer" aria-hidden="true">4s</span>
        </div>
        <div data-slot="aui_turn-activity" role="status"><span class="dither" aria-hidden="true"></span></div>
      </div></html>`)
    const row = page.locator('[data-slot=aui_response-loading]')
    const glyph = row.locator(':scope > span:first-child')
    const timer = row.locator('[data-slot=activity-timer]')
    const animations = () => page.evaluate(() => document.getAnimations()
      .map(a => a.animationName).filter(name => name?.startsWith('zf-response')).sort())
    const running = ['zf-response-orbit', 'zf-response-star']
    // StatusPulse writes opacity through the Web Animations API on the older host.
    await glyph.evaluate(el => el.animate([{ opacity: .5 }, { opacity: .5 }], 60000))
    const style = await page.addStyleTag({ content: skyStyleFor(new Date()) })
    assert.deepEqual(await animations(), running)
    assert.equal(await glyph.evaluate(el => getComputedStyle(el).opacity), '1')
    assert.equal(await timer.evaluate(el => getComputedStyle(el).fontSize), '12px')
    assert.equal(await row.getAttribute('aria-live'), 'polite')
    assert.equal(await row.getAttribute('aria-label'), 'Loading response')
    const sample = time => glyph.evaluate((el, t) => {
      const orbit = document.getAnimations().find(a => a.animationName === 'zf-response-orbit')
      orbit.pause()
      orbit.currentTime = t
      const rect = el.parentElement.querySelector('[data-slot=activity-timer]').getBoundingClientRect()
      return { point: getComputedStyle(el, '::after').transform, timer: [rect.x, rect.y] }
    }, time)
    const start = await sample(0)
    const mid = await sample(1600)
    assert.notEqual(start.point, mid.point)
    assert.deepEqual(start.timer, mid.timer)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    assert.deepEqual(await animations(), [])
    assert.equal(await glyph.evaluate(el => getComputedStyle(el, '::before').content), '""')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.locator('html').evaluate(el => { el.dataset.zephyrMotion = 'off' })
    assert.deepEqual(await animations(), [])
    await page.locator('html').evaluate(el => { delete el.dataset.zephyrMotion })
    await page.locator('[data-chat-surface]').evaluate(el => el.setAttribute('data-chat-unfocused', ''))
    assert.deepEqual(await animations(), [])
    await page.locator('[data-chat-surface]').evaluate(el => el.removeAttribute('data-chat-unfocused'))

    // Newer Portal wraps the glyph, and adds progress copy alongside the timer.
    await glyph.evaluate(el => {
      el.outerHTML = '<span class="aui-wait-glyph-cell" data-slot="aui_wait-glyph" aria-hidden="true"><svg class="aui-wait-glyph"></svg></span><span data-slot="aui_wait-label">Loading model · 42%</span>'
    })
    assert.deepEqual(await animations(), running)
    assert.equal(await row.locator('svg').isVisible(), false)
    assert.ok(await row.getByText('Loading model · 42%').isVisible())
    assert.ok(await timer.isVisible())
    await style.evaluate(el => { el.disabled = true })
    assert.deepEqual(await animations(), [])
    assert.ok(await row.locator('svg').isVisible())
    await style.evaluate(el => { el.disabled = false })
    assert.deepEqual(await animations(), running)
    await row.evaluate(el => { el.outerHTML = '<div class="aui-md">First token</div>' })
    assert.deepEqual(await animations(), [])
    assert.match(await page.locator('.dither').evaluate(el => getComputedStyle(el).backgroundImage), /conic-gradient/)
  } finally { await browser.close() }
})
