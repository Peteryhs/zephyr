import test from 'node:test'
import assert from 'node:assert/strict'
import { setAuroraLook } from '../src/constants.js'
import { glassSkin, setGlass, setLookMode, setSkin } from '../src/material.js'
import { skyStyleFor } from '../src/styles/appearance.js'
import { loadBrowserTools } from './browser-fixture.mjs'

const tools = loadBrowserTools()

// Portal stage.css centres the same dock that later moves to the bottom.
// TooltipContent renders through a portal outside the chat surface.
const fixture = `<!doctype html>
<html class="dark" data-shell="portal" data-hermes-theme="zephyr-sky">
<style>
  :root { --dt-background: var(--ui-bg-chrome); --ui-bg-chrome: #14151a }
  body { margin: 0 }
  [data-chat-surface] { position: relative; height: 100vh; container: chat-stage / size }
  [data-slot=composer-dock] { position: absolute; left: 50%; top: calc(50% - .9375rem); translate: -50% -50%; width: min(90%, 650px) }
  :root[data-shell=portal] [data-portal-composer] [data-slot=composer-surface] {
    position: relative; border: 1px solid #333 !important; padding: 7px 7px 9px;
  }
  .portal-composer-body { display: flex; align-items: center; height: 36px }
  .portal-composer-edge { position: absolute; inset: auto 0 0; height: 2px; background: linear-gradient(to right, blue, red, yellow) }
  .portal-composer-edge + [aria-hidden] { position: absolute; bottom: 2px }
  .tooltip-bubble { background: white; color: var(--dt-background) }
  .tooltip-bubble [data-slot=tooltip-arrow] { fill: white }
</style>
<body>
  <div data-chat-surface data-chat-landing="true">
    <div data-slot="composer-dock" data-redesigned-composer>
      <div data-slot="composer-root" data-portal-composer>
        <div data-slot="composer-surface">
          <span class="portal-composer-edge" aria-hidden></span><div aria-hidden></div>
          <div class="portal-composer-body">
            <button>+</button><input placeholder="Ask Hermes anything"><button>Send</button>
          </div>
        </div>
        <div class="portal-voice-glow"></div>
      </div>
    </div>
  </div>
  <div class="tooltip-bubble" data-slot="tooltip-content">
    <div data-slot="tooltip-label">History</div><svg data-slot="tooltip-arrow"></svg>
  </div>
</body></html>`

test('new-chat mark yields to native content and the composer keeps focus without its spectrum', { skip: !tools }, async () => {
  const browser = await tools.chromium.launch({ ...tools.launchOptions, args: ['--no-sandbox'] })
  try {
    const page = await browser.newPage()
    await page.setContent(fixture)
    const dock = page.locator('[data-slot=composer-dock]')
    const stage = page.locator('[data-chat-surface]')
    const height = await dock.evaluate(el => el.offsetHeight)
    const controlOffsets = () => page.locator('.portal-composer-body > *').evaluateAll(controls =>
      controls.map(el => {
        const card = el.closest('[data-slot=composer-surface]').getBoundingClientRect()
        const box = el.getBoundingClientRect()
        return (box.top + box.bottom - card.top - card.bottom) / 2
      }))
    assert.deepEqual(await controlOffsets(), [-1, -1, -1])
    const style = await page.addStyleTag({ content: skyStyleFor(new Date()) })
    const mark = () => dock.evaluate(el => getComputedStyle(el, '::after').content)
    for (const width of [354, 1040]) {
      await page.setViewportSize({ width, height: 620 })
      assert.match(await mark(), /Hermes/)
      const layout = await dock.evaluate(el => {
        const orbit = getComputedStyle(el, '::before')
        const text = getComputedStyle(el, '::after')
        return {
          center: el.getBoundingClientRect().top + (el.offsetHeight - parseFloat(orbit.height) - parseFloat(orbit.bottom) + el.offsetHeight) / 2,
          height: el.offsetHeight, orbit: parseFloat(orbit.width), opacity: text.opacity,
          bottom: parseFloat(text.bottom), pointer: text.pointerEvents,
        }
      })
      assert.ok(Math.abs(layout.center - 310) < 6, 'wind trails and input are centered as one unit')
      assert.equal(layout.height, height)
      assert.deepEqual(await controlOffsets(), [0, 0, 0])
      assert.ok(layout.orbit < width)
      assert.ok(layout.bottom > height)
      assert.equal(layout.opacity, '1')
      assert.equal(layout.pointer, 'none')
    }
    const surface = page.locator('[data-slot=composer-surface]')
    const border = () => surface.evaluate(el => getComputedStyle(el).borderColor)
    const idle = await border()
    await page.locator('input').focus()
    assert.notEqual(await border(), idle)
    assert.equal(await page.locator('.portal-composer-edge').isVisible(), false)
    assert.equal(await page.locator('.portal-voice-glow').evaluate(el => getComputedStyle(el).display), 'block')
    await dock.evaluate(el => el.insertAdjacentHTML('afterbegin', '<div class="discovery-landing-greeting">Welcome</div>'))
    assert.equal(await mark(), 'none')
    await page.locator('.discovery-landing-greeting').evaluate(el => el.remove())
    await stage.evaluate(el => el.style.setProperty('--composer-measured-height', '400px'))
    assert.equal(await dock.evaluate(el => getComputedStyle(el, '::after').opacity), '0')
    await stage.evaluate(el => el.style.removeProperty('--composer-measured-height'))
    await page.setViewportSize({ width: 600, height: 430 })
    assert.equal(await mark(), 'none')
    await page.setViewportSize({ width: 600, height: 650 })
    await stage.evaluate(el => { el.dataset.chatLanding = 'false' })
    assert.equal(await mark(), 'none')
    assert.deepEqual(await controlOffsets(), [0, 0, 0])
    await style.evaluate(el => el.remove())
    assert.deepEqual(await controlOffsets(), [-1, -1, -1])
    assert.equal(await page.locator('.portal-composer-edge').isVisible(), true)
  } finally { await browser.close() }
})

test('expanded Portal aligns wrapped attachments to the draft and keeps remove buttons clear', { skip: !tools }, async () => {
  const browser = await tools.chromium.launch({ ...tools.launchOptions, args: ['--no-sandbox'] })
  try {
    const page = await browser.newPage()
    await page.setContent(fixture)
    await page.addStyleTag({ content: `
      .portal-composer-body[data-expanded] { display: grid; height: auto; row-gap: 2px;
        grid-template-areas: 'q q q' 'chips chips chips' 'field field field' 'add . tools' }
      [data-slot=portal-composer-queued] { grid-area: q }
      [data-slot=composer-attachments] { grid-area: chips; display: flex; flex-wrap: wrap;
        gap: 6px; padding: 8px 8px 0 0; overflow: hidden }
      [data-slot=composer-attachments] > div { position: relative; width: 120px; height: 32px }
      [data-slot=composer-attachment-remove] { position: absolute; top: -4px; right: -4px; width: 14px; height: 14px }
      .portal-composer-field { grid-area: field; padding: 4px 6px 2px }
      [data-slot=composer-rich-input] { padding: 4px 2px }
      .portal-composer-add { grid-area: add; width: 36px; height: 36px; display: grid; place-items: center }
    ` })
    const body = page.locator('.portal-composer-body')
    await body.evaluate(el => {
      el.dataset.expanded = ''
      const chip = '<div>plugin.js<button data-slot="composer-attachment-remove">×</button></div>'
      el.innerHTML = `<div data-slot="composer-attachments">${chip.repeat(4)}</div>
        <div class="portal-composer-field"><div data-slot="composer-rich-input">Draft</div></div>
        <div class="portal-composer-add"><svg width="20" height="20"></svg></div>`
    })
    await page.addStyleTag({ content: skyStyleFor(new Date()) })
    for (const width of [354, 1040]) {
      await page.setViewportSize({ width, height: 640 })
      const layout = await body.evaluate(el => {
        const card = el.closest('[data-slot=composer-surface]').getBoundingClientRect()
        const list = el.firstElementChild
        const bounds = list.getBoundingClientRect()
        const chips = [...list.children].map(node => node.getBoundingClientRect())
        const text = new Range()
        text.selectNodeContents(el.querySelector('[data-slot=composer-rich-input]'))
        return {
          top: chips[0].top - card.top,
          starts: chips.filter((chip, i) => !i || chip.top !== chips[i - 1].top).map(chip => chip.left - card.left),
          draft: text.getBoundingClientRect().left - card.left,
          add: el.querySelector('svg').getBoundingClientRect().left - card.left,
          clear: [...list.querySelectorAll('button')].every(button => {
            const rect = button.getBoundingClientRect()
            return rect.top >= bounds.top && rect.right <= bounds.right
          }),
        }
      })
      assert.deepEqual(layout, { top: 16, starts: width === 354 ? [16, 16] : [16], draft: 16, add: 16, clear: true })
    }
    await body.evaluate(el => el.insertAdjacentHTML('afterbegin', '<div data-slot="portal-composer-queued">Queued</div>'))
    assert.equal(await body.evaluate(el => getComputedStyle(el.parentElement).paddingTop), '8px')
  } finally { await browser.close() }
})

test('Portal motifs and selected navigation follow the scene in a narrow pane', { skip: !tools }, async () => {
  const browser = await tools.chromium.launch({ ...tools.launchOptions, args: ['--no-sandbox'] })
  try {
    const page = await browser.newPage({ viewport: { width: 330, height: 610 } })
    await page.setContent(fixture.replace('</body>', `
      <div data-slot="global-nav">
        <div class="portal-nav-row" aria-current="page"><span class="portal-nav-row-icon"></span></div>
        <div class="portal-nav-row"></div>
      </div></body>`))
    const sheet = await page.addStyleTag({ content: skyStyleFor(new Date()) })
    const render = async heldPhase => {
      const css = skyStyleFor(new Date(2026, 0, 1, 12), false, { heldPhase })
      await sheet.evaluate((node, value) => { node.textContent = value }, css)
      const result = await page.locator('[data-slot=composer-dock]').evaluate(dock => {
        const mark = getComputedStyle(dock, '::after')
        const motif = getComputedStyle(dock, '::before')
        const [active, idle] = document.querySelectorAll('.portal-nav-row')
        const bottom = dock.getBoundingClientRect().bottom
        const angle = (parseFloat(motif.rotate) || 0) * Math.PI / 180
        const halfHeight = Math.hypot(Math.cos(angle) * parseFloat(motif.height), Math.sin(angle) * parseFloat(motif.width)) / 2
        const top = bottom - Math.max(parseFloat(mark.bottom) + parseFloat(mark.height),
          parseFloat(motif.bottom) + parseFloat(motif.height) / 2 + halfHeight)
        return {
          width: Math.max(parseFloat(mark.width), parseFloat(motif.width)),
          offset: Math.abs((top + bottom - innerHeight) / 2),
          label: mark.textTransform, ink: mark.color, weight: mark.fontWeight,
          shape: motif.maskImage, ornament: motif.content, background: motif.backgroundImage,
          active: getComputedStyle(active).backgroundImage,
          idle: getComputedStyle(idle).backgroundImage,
        }
      })
      assert.ok(result.offset < 8, 'landing group is visually centered for every theme')
      assert.ok(result.width > 0 && result.width < 330)
      assert.match(result.active, /linear-gradient/)
      assert.equal(result.idle, 'none')
      return result
    }
    const day = await render('day')
    assert.match(day.shape, /url\("data:image\/svg\+xml,/)
    for (const phase of ['dawn', 'sunrise', 'dusk', 'night']) {
      const sky = await render(phase)
      assert.equal(sky.shape, day.shape)
      assert.notEqual(sky.background, day.background)
      assert.notEqual(sky.active, day.active)
    }
    setAuroraLook(true)
    assert.match((await render()).ornament, /✦/)
    setAuroraLook(false)
    setLookMode('gruvbox')
    const print = await render()
    assert.equal(print.weight, '700')
    setGlass({ tint: 0.4, accent: '#98aef5' })
    setSkin(glassSkin())
    assert.notEqual((await render()).background, print.background)
    setLookMode('custom')
    setSkin({ ink: '#fceddf' })
    const custom = await render()
    assert.equal(custom.label, 'uppercase')
    assert.equal(custom.ink, 'rgb(252, 237, 223)')
  } finally {
    setAuroraLook(false)
    setLookMode('sunset')
    setGlass({})
    setSkin({})
    await browser.close()
  }
})

test('body-portalled tooltip label stays readable when the sky clears the window background', { skip: !tools }, async () => {
  const browser = await tools.chromium.launch({ ...tools.launchOptions, args: ['--no-sandbox'] })
  try {
    const page = await browser.newPage()
    for (const chrome of [false, true]) {
      await page.setContent(fixture)
      await page.addStyleTag({ content: skyStyleFor(new Date(), true, { chrome }) })
      const colors = await page.locator('.tooltip-bubble').evaluate(el => ({
        fill: getComputedStyle(el).backgroundColor,
        arrow: getComputedStyle(el.querySelector('svg')).fill,
        text: getComputedStyle(el.firstElementChild).color,
      }))
      assert.equal(colors.arrow, colors.fill)
      assert.equal(colors.fill, 'rgb(23, 27, 38)')
      assert.equal(colors.text, 'rgb(245, 247, 255)')
    }
  } finally { await browser.close() }
})
