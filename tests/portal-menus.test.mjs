import test from 'node:test'
import assert from 'node:assert/strict'
import { loadBrowserTools } from './browser-fixture.mjs'
import { skyStyleFor } from '../src/styles/appearance.js'
import { setAuroraLook } from '../src/constants.js'
import { setLookMode, setSkin } from '../src/material.js'

const tools = loadBrowserTools()

// Portal 2e0157dd93 mounts each filter and Radix layer directly under body.
// Keep the relevant sizing and collision rules here to exercise the cascade.
const fixture = `<!doctype html><html class="dark" data-shell="portal" data-hermes-theme="zephyr-sky">
<style>
  * { box-sizing: border-box }
  [data-testid] { height:32px; font-size:14px }
  [data-slot=dropdown-menu-content] { min-width:14rem; padding:4px; border:1px solid; background:#141428 }
  [data-slot=dropdown-menu-content]:has(.mp-bar) {
    container: model-picker / inline-size; width:26rem;
    max-width:calc(var(--radix-dropdown-menu-content-available-width, 100vw) - 1rem);
  }
  .mp-bar, .mp-anchor, .mp-search, .row, .facts, [data-slot=model-price] { display:flex }
  .mp-search, .mp-control { height:40px }
  .mp-search, input { flex:1; min-width:0 }
  .mp-provider-trigger { width:108px }
  .mp-filter-trigger { width:40px }
  .mp-option, .row { min-height:36px; height:auto }
  .row { padding:4px 10px; align-items:center }
  .name { min-width:112px; flex:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis }
  .facts, [data-slot=model-price] { flex-wrap:wrap }
  [data-slot=model-price] { flex-shrink:0 }
  [data-variant=accent] { background:tomato }
  @media(pointer:coarse) { .mp-control, .mp-search, .mp-option, .row { min-height:44px } }
</style>
<div data-portal-composer><div class="portal-composer-tools">
  <button data-testid="model-pill">DeepSeek</button><button data-testid="reasoning-pill">High</button>
</div></div>
<div data-slot="dropdown-menu-content" data-model-picker-surface="true" id="picker">
  <div data-slot="model-picker-filter-bar" class="mp-bar">
    <div class="mp-search"><input class="mp-search-input"></div>
    <div class="mp-anchor"><button class="mp-control mp-filter-trigger"></button></div>
    <div class="mp-anchor"><button class="mp-control mp-provider-trigger">Providers</button></div>
  </div>
  <div data-slot="model-catalog-menu"><div data-slot="dropdown-menu-sub-trigger" class="row" data-kb-active>
    <span class="name">A very long model name with a version</span><span class="facts"></span><span>✓</span>
  </div></div>
</div>
<div class="mp-menu" data-slot="model-picker-provider-menu"><button class="mp-option">Provider</button></div>
<div data-slot="popover-content" data-variant="accent"></div>
<div data-slot="dropdown-menu-content" id="effort" data-model-picker-surface="true"></div>
${['model-picker-filter-menu','benchmark-help-popover','dropdown-menu-sub-content','context-menu-content',
  'context-menu-sub-content','select-content','popover-content','composer-completion-drawer']
  .map(slot => `<div class="layer" data-slot="${slot}"></div>`).join('')}
</html>`

test('Portal desktop picker stays compact and leaves usable search and price space', { skip: !tools }, async () => {
  const browser = await tools.chromium.launch({ ...tools.launchOptions, args: ['--no-sandbox'] })
  try {
    const page = await browser.newPage()
    await page.setContent(fixture)
    await page.addStyleTag({ content: skyStyleFor(new Date()) })
    const width = () => page.locator('#picker').evaluate(el => el.offsetWidth)
    assert.equal(await width(), 376)
    assert.deepEqual(await page.locator('[data-testid]').evaluateAll(nodes =>
      nodes.map(n => [getComputedStyle(n).fontSize, n.offsetHeight])), [['13px', 32], ['13px', 32]])
    assert.equal(await page.locator('.row').evaluate(el => el.offsetHeight), 32)
    assert.equal(await page.locator('.mp-control').first().evaluate(el => el.offsetHeight), 34)
    await page.locator('.facts').evaluate(el => {
      el.innerHTML = '<span data-slot="model-price"><span>$12.50/$37.50</span><span> · $0.015 cached</span><span>−50%</span></span>'
    })
    assert.equal(await width(), 400)
    await page.locator('#picker').evaluate(el => el.style.setProperty('--radix-dropdown-menu-content-available-width', '340px'))
    assert.equal(await width(), 324)
    await page.setViewportSize({ width: 280, height: 560 })
    assert.equal(await width(), 248)
    assert.ok(await page.locator('.mp-search-input').evaluate(el => el.offsetWidth > 150))
    assert.ok(await page.locator('.row').evaluate(el => el.scrollWidth <= el.clientWidth))
    assert.ok(await page.locator('.facts').evaluate(el => el.getBoundingClientRect().top >= el.previousElementSibling.getBoundingClientRect().bottom))
    await page.locator('html').evaluate(el => el.dataset.shell = 'classic')
    assert.equal(await page.locator('.mp-control').first().evaluate(el => el.offsetHeight), 40)
  } finally { await browser.close() }
})

test('detached menu layers share scene colors, preserving touch sizing and special popovers', { skip: !tools }, async () => {
  const browser = await tools.chromium.launch({ ...tools.launchOptions, args: ['--no-sandbox'] })
  try {
    const page = await browser.newPage({ hasTouch: true })
    await page.setContent(fixture)
    const sheet = await page.addStyleTag({ content: skyStyleFor(new Date()) })
    const fills = new Set()
    for (const look of ['sky', 'aurora', 'gruvbox', 'custom']) {
      setAuroraLook(look === 'aurora')
      if (look === 'gruvbox' || look === 'custom') setLookMode(look)
      if (look === 'custom') setSkin({ accent: '#ffb4d8', ground: '#391732', deeper: '#260e20' })
      await sheet.evaluate((el, css) => { el.textContent = css }, skyStyleFor(new Date()))
      const colors = await page.locator('#picker, #effort, .mp-menu, .layer').evaluateAll(els =>
        els.map(el => getComputedStyle(el).backgroundColor))
      assert.equal(new Set(colors).size, 1)
      fills.add(colors[0])
    }
    assert.equal(fills.size, 4)
    assert.equal(await page.locator('[data-variant=accent]').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 99, 71)')
    assert.ok(await page.locator('.mp-control, .mp-option, .row').evaluateAll(els => els.every(el => el.offsetHeight >= 44)))
    await sheet.evaluate((el, css) => { el.textContent = css }, skyStyleFor(new Date(), false, { chrome: false }))
    assert.equal(await page.locator('#picker').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(20, 20, 40)')
  } finally {
    setLookMode('sunset')
    setAuroraLook(false)
    setSkin({})
    await browser.close()
  }
})
