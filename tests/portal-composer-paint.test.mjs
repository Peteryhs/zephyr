import test from 'node:test'
import assert from 'node:assert/strict'
import { loadBrowserTools } from './browser-fixture.mjs'
import { materialVars, setSkin, glassSkin } from '../src/material.js'
import { SKIN_DEFAULTS } from '../src/constants.js'
import { portalChromeCss } from '../src/styles/portal.js'

const tools = loadBrowserTools()

test('docked Portal composer lets more scenery through without changing popped-out or text', { skip: !tools?.PNG, timeout: 30000 }, async () => {
  const { chromium, PNG, launchOptions } = tools
  const browser = await chromium.launch({ headless: true, ...launchOptions, args: ['--no-sandbox'] })
  try {
    const page = await browser.newPage({ viewport: { width: 500, height: 240 } })
    for (const [name, gruv, glass] of [['sky', false, false], ['gruvbox', true, false], ['glass', true, true], ['custom', true, false]]) {
      setSkin(name === 'glass' ? glassSkin() : name === 'custom' ? { ...SKIN_DEFAULTS, bubbleTint: '#533d52', cardTint: '#3a293c' } : SKIN_DEFAULTS)
      const css = [...materialVars(gruv), ...portalChromeCss({ gruv, glass, zf: { tint: [20, 24, 30], night: 0 }, aurora: false, sideDensity: 0.9 })].join('\n')
      // The host's composer-root binds --composer-fill to --portal-composer-fill;
      // its absolute backing child paints that value using background-color.
      await page.setContent(`<!doctype html><html class="dark" data-shell="portal" data-hermes-theme="zephyr-sky"><style>
        body { margin: 0; background: rgb(30,35,45); color: rgb(250,251,253) }
        [data-slot=composer-dock] { display: inline-block; width: 200px; margin: 20px }
        [data-slot=composer-root] { --composer-fill: var(--portal-composer-fill) }
        [data-slot=composer-surface] { position: relative; height: 140px; isolation: isolate }
        [data-slot=composer-surface] > div[aria-hidden] { position: absolute; inset: 0; z-index: -1; background-color: var(--composer-fill) }
        ${css}
      </style><body><div data-slot="composer-dock" data-redesigned-composer><div data-slot="composer-root"><div data-slot="composer-surface"><div aria-hidden="true"></div><span>Sample text</span></div></div></div><div data-slot="composer-dock" data-redesigned-composer data-popped-out><div data-slot="composer-root"><div data-slot="composer-surface"><div aria-hidden="true"></div><span>Sample text</span></div></div></div></body></html>`)
      const paints = await page.locator('[data-slot=composer-surface]').evaluateAll(nodes => nodes.map(node => ({
        background: getComputedStyle(node).backgroundImage,
        backing: getComputedStyle(node.firstElementChild).backgroundColor,
        ink: getComputedStyle(node.querySelector('span')).color,
      })))
      assert.match(paints[0].background, /linear-gradient/)
      assert.match(paints[1].background, /linear-gradient/)
      assert.notEqual(paints[0].background, paints[1].background, name)
      assert.equal(paints[0].backing, 'rgba(0, 0, 0, 0)')
      assert.equal(paints[0].ink, paints[1].ink)
      const sample = async background => {
        await page.evaluate(value => { document.body.style.background = value }, background)
        const png = PNG.sync.read(await page.screenshot())
        return [100, 340].map(x => {
          const i = (110 * png.width + x) * 4
          return [png.data[i], png.data[i + 1], png.data[i + 2]]
        })
      }
      const dark = await sample('rgb(10, 10, 10)')
      const light = await sample('rgb(210, 210, 210)')
      const response = (i, channel) => light[i][channel] - dark[i][channel]
      for (let channel = 0; channel < 3; channel++) {
        assert.ok(response(0, channel) > response(1, channel) + 5,
          `${name} channel ${channel}: docked ${response(0, channel)}, popped-out ${response(1, channel)}`)
      }
    }
  } finally { setSkin(SKIN_DEFAULTS); await browser.close() }
})

test('transcript ink fades out before each glass dock, with independent top fades and a solid jump button', { skip: !tools?.PNG }, async () => {
  const { chromium, PNG, launchOptions } = tools
  const browser = await chromium.launch({ headless: true, ...launchOptions, args: ['--no-sandbox'] })
  try {
    const page = await browser.newPage({ viewport: { width: 600, height: 300 } })
    const css = [...materialVars(false), ...portalChromeCss({ gruv: false, glass: false, zf: { tint: [20, 24, 30], night: 0 }, aurora: false, sideDensity: 0.9 })].join('\n')
    const pane = (overlap, top) => `<section data-chat-surface style="--composer-surface-measured-height:${overlap}px">
      <div data-slot="aui_thread-viewport" ${top}><div class="ink"></div></div>
      <button class="thread-jump-button" data-state="in"></button>
      <div data-slot="composer-dock" data-redesigned-composer><div data-slot="composer-surface"></div></div>
    </section>`
    await page.setContent(`<!doctype html><html class="dark" data-shell="portal" data-hermes-theme="zephyr-sky" data-zf-chrome="on"><style>
      body { display:flex; margin:0; background:rgb(20,40,60) }
      section { position:relative; width:300px; height:300px }
      [data-slot=aui_thread-viewport] { height:270px; overflow:hidden }
      .ink { background:var(--ink,white); height:500px }
      [data-slot=composer-dock] { position:absolute; inset:auto 20px 14px; padding-top:16px }
      [data-slot=composer-surface] { height:var(--composer-surface-measured-height) }
      .thread-jump-button { position:absolute; width:100px; height:32px; left:100px; bottom:calc(var(--composer-surface-measured-height) + 30px); border:0 }
      ${css}</style><body>${pane(56,'data-zf-scrolled')}${pane(120,'data-zf-prompt-edge style="--zf-prompt-edge:30"')}</body></html>`)
    const sample = async () => {
      const png = PNG.sync.read(await page.screenshot())
      return (x, y) => [...png.data.slice((y * png.width + x) * 4, (y * png.width + x) * 4 + 3)]
    }
    const on = await sample()
    assert.ok(on(45, 1)[0] < 70 && on(345, 31)[0] < 70, 'top and pinned-prompt fades still work')
    for (const [x, edge] of [[50, 214], [350, 150]]) {
      assert.equal(on(x, edge - 9)[0], 255, 'last readable line above the clearance stays whole')
      assert.ok(on(x, edge - 3)[0] > on(x, edge + 2)[0], 'no hard cut')
      assert.deepEqual(on(x, edge + 6), [20, 40, 60], 'only scenery remains')
    }
    await page.evaluate(() => document.body.style.setProperty('--ink', 'black'))
    const off = await sample()
    for (const [x, y] of [[150, 196], [450, 130], [120, 246], [420, 192]]) {
      assert.deepEqual(on(x, y), off(x, y), 'changing transcript pixels cannot affect the pill or composer')
    }
    await page.evaluate(() => {
      document.querySelector('section').style.setProperty('--composer-surface-measured-height', '144px')
      document.querySelector('[data-slot=aui_thread-viewport]').removeAttribute('data-zf-scrolled')
    })
    assert.deepEqual((await sample())(50, 135), [20, 40, 60], 'multiline expansion at scrollTop zero')
    await page.emulateMedia({ contrast: 'more' })
    assert.equal(await page.locator('[data-slot=composer-surface]').first().evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(17, 18, 24)')
    await page.emulateMedia({ contrast: 'no-preference' })
    await page.locator('[data-slot=composer-dock]').first().evaluate(el => el.setAttribute('data-popped-out', ''))
    assert.equal(await page.locator('[data-slot=aui_thread-viewport]').first().evaluate(el => getComputedStyle(el).maskImage), 'none')
  } finally { await browser.close() }
})
