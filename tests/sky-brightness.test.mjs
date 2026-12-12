import test from 'node:test'
import assert from 'node:assert/strict'
import { loadBrowserTools } from './browser-fixture.mjs'
import { assemblePlugin } from '../scripts/build.mjs'

const browserTools = loadBrowserTools()

const luminance = rgb => rgb.map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  .reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0)
const ink = luminance([250, 251, 253])
const measure = (PNG, bytes) => {
  const { data, width, height } = PNG.sync.read(bytes)
  let peak = 0, rgb = []
  for (let i = 0; i < data.length; i += 4) {
    const sample = [data[i], data[i + 1], data[i + 2]]
    const value = luminance(sample)
    if (value > peak) { peak = value; rgb = sample }
  }
  return { rgb, peak, contrast: (ink + 0.05) / (peak + 0.05), width, height }
}

test('rendered sky keeps light text readable across weather and fallback', { skip: !browserTools?.PNG, timeout: 120000 }, async () => {
  const { chromium, PNG, launchOptions } = browserTools
  let { output } = await assemblePlugin()
  output = output.replace(/^import\s+.*?\s+from\s+['"][^'"]+['"]\s*;?\s*$/gm, '')
    .replace('export default {', 'const __plugin = {')
  output += '\nexport { createSky, WEATHER_PRESETS, skyStyleFor, setLookMode };\n'
  const browser = await chromium.launch({ headless: true, ...launchOptions, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  try {
    const context = await browser.newContext({ viewport: { width: 960, height: 640 }, timezoneId: 'America/Toronto' })
    const page = await context.newPage()
    await page.route('http://sky.test/**', route => route.request().url().endsWith('/bundle.js')
      ? route.fulfill({ body: output, contentType: 'text/javascript' })
      : route.fulfill({ body: '<!doctype html><html><head></head><body></body></html>', contentType: 'text/html' }))
    await page.goto('http://sky.test/')
    await page.evaluate(() => Object.defineProperty(document, 'hasFocus', { value: () => true }))
    const modes = await page.evaluate(async () => Object.keys((await import('/bundle.js')).WEATHER_PRESETS))
    const results = []
    for (const blur of [0, 5]) for (const weather of modes) {
      await page.evaluate(async ({ weather, blur }) => {
        const api = await import('/bundle.js')
        window.sky?.dispose()
        const sky = api.createSky({ quality: 'high', deferFirstFrame: true, lat: 43.6532, lng: -79.3832 })
        if (!sky) throw Error('WebGL unavailable')
        sky.setHold(new Date(2026, 6, 15, 12)); sky.setWeather(api.WEATHER_PRESETS[weather], 0, true)
        sky.setBlur(blur, 0); sky.start(); window.sky = sky
        await new Promise(resolve => setTimeout(resolve, 250)); sky.stop()
        sky.canvas.style.zIndex = '1'
      }, { weather, blur })
      const measured = measure(PNG, await page.locator('#zephyr-gl-sky canvas').screenshot())
      results.push({ weather, blur, ...measured })
      assert.ok(measured.contrast >= 4.5, `${weather} blur ${blur}: ${JSON.stringify(measured)}`)
    }
    await page.evaluate(async () => {
      window.sky.dispose()
      const api = await import('/bundle.js')
      api.setLookMode('sunset')
      const style = document.createElement('style')
      style.textContent = api.skyStyleFor(new Date(2026, 6, 15, 12), false, { backdrop: true, chrome: false })
      document.head.appendChild(style)
    })
    const fallback = measure(PNG, await page.screenshot())
    assert.ok(fallback.contrast >= 4.5, `fallback: ${JSON.stringify(fallback)}`)
    const clear = results.find(x => x.weather === 'clear' && x.blur === 0)
    assert.ok(clear.peak > 0.05, 'clear sky must contain a rendered daytime frame')
    assert.ok(new Set(results.filter(x => x.blur === 0).map(x => x.rgb.join(','))).size > 1, 'weather must affect rendered frames')
    const worst = results.reduce((a, b) => a.contrast < b.contrast ? a : b)
    console.log('sky brightness:', JSON.stringify({ clear: results.filter(x => x.weather === 'clear'), worst, fallback }))
  } finally { await browser.close() }
})
