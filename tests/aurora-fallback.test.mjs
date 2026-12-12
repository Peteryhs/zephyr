import test from 'node:test'
import assert from 'node:assert/strict'
import { setAuroraLook } from '../src/constants.js'
import { setLookMode } from '../src/material.js'
import { skyStyleFor } from '../src/styles/appearance.js'
import { loadBrowserTools } from './browser-fixture.mjs'

const browserTools = loadBrowserTools()
const moment = new Date(2026, 6, 15, 12)
const css = (aurora, gl, backdrop) => {
  setLookMode('sunset')
  setAuroraLook(aurora)
  return skyStyleFor(moment, gl, { backdrop, chrome: true })
}

test('static Aurora renders curved green and violet light in Portal without WebGL', { skip: !browserTools?.PNG }, async () => {
  const { chromium, PNG, launchOptions } = browserTools
  const browser = await chromium.launch({ headless: true, ...launchOptions, args: ['--no-sandbox'] })
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 640 } })
    const render = async stylesheet => {
      await page.setContent(`<html class="dark" data-shell="portal" data-hermes-theme="zephyr-sky"><head><style>${stylesheet}</style></head><body><div data-contrib-shell></div><div id="stars" style="position:fixed;inset:0;pointer-events:none"><div style="position:absolute;left:20px;top:20px;width:3px;height:3px;background:white"></div></div></body></html>`)
      return PNG.sync.read(await page.screenshot())
    }
    const aurora = await render(css(true, false, true))
    const sky = await render(css(false, false, true))
    let green = 0, violet = 0, changed = 0, peak = 0
    const linear = n => (n /= 255) <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4
    for (let y = 40; y < aurora.height; y += 4) for (let x = 0; x < aurora.width; x += 4) {
      const i = (y * aurora.width + x) * 4
      const [r, g, b] = aurora.data.subarray(i, i + 3)
      if (g > r * 1.35 && g > b * 1.05 && g > 20) green++
      if (b > g * 1.2 && r > g * 1.08 && b > 15) violet++
      if (Math.abs(r - sky.data[i]) + Math.abs(g - sky.data[i + 1]) + Math.abs(b - sky.data[i + 2]) > 12) changed++
      peak = Math.max(peak, 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b))
    }
    assert.ok(green > 100, `green curtain pixels: ${green}`)
    assert.ok(violet > 100, `violet curtain pixels: ${violet}`)
    assert.ok(changed > 1000, `distinct from ordinary sky: ${changed}`)
    assert.ok((1.05 / (peak + 0.05)) >= 4.5, `white text contrast: ${peak}`)
    const star = (20 * aurora.width + 20) * 4
    assert.deepEqual([...aurora.data.subarray(star, star + 3)], [255, 255, 255])
    assert.match(css(true, true, true), /html::before \{ content: none; \}/)
    assert.doesNotMatch(css(true, false, false), /rgba\(57, 220, 151/)
    assert.doesNotMatch(css(false, false, true), /rgba\(57, 220, 151/)
  } finally {
    setAuroraLook(false)
    await browser.close()
  }
})
