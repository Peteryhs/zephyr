import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { assemblePlugin } from '../scripts/build.mjs'
import { loadBrowserTools } from './browser-fixture.mjs'

const tools = loadBrowserTools()
const fixture = name => readFile(new URL(`./node_modules/${name}`, import.meta.url), 'utf8')

test('Aurora selection updates the live sky, paints curtains, and restores weather', { skip: !tools?.PNG, timeout: 60000 }, async () => {
  const { chromium, PNG, launchOptions } = tools
  const { output } = await assemblePlugin() // the shipping bundle, assembled in memory without writing plugin.js
  const bundle = output.replaceAll("'@hermes/plugin-sdk'", "'/sdk.js'").replaceAll("'react/jsx-runtime'", "'/jsx.js'").replaceAll("'react'", "'/react.js'")
  const scripts = { '/bundle.js': bundle, '/sdk.js': await fixture('@hermes/plugin-sdk/index.js'), '/jsx.js': await fixture('react/jsx-runtime.js'), '/react.js': await fixture('react/index.js') }
  const browser = await chromium.launch({ headless: true, ...launchOptions, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 640 }, timezoneId: 'America/Toronto' })
    await page.route('http://aurora.test/**', route => {
      const source = scripts[new URL(route.request().url()).pathname]
      return route.fulfill(source ? { body: source, contentType: 'text/javascript' } : { body: '<!doctype html><html><body></body></html>', contentType: 'text/html' })
    })
    await page.goto('http://aurora.test/')
    await page.evaluate(async () => {
      Object.defineProperty(document, 'hasFocus', { value: () => true })
      const RealDate = Date, fixed = new RealDate(2026, 0, 15, 23, 30).getTime()
      globalThis.Date = class extends RealDate { constructor(...args) { super(...(args.length ? args : [fixed])) } static now() { return fixed } }
      // Capture actual GL uniform writes, rather than inferring state from the settings UI.
      const names = new WeakMap(), proto = WebGLRenderingContext.prototype
      const loc = proto.getUniformLocation, uniform = proto.uniform1f, uniform3 = proto.uniform3f
      window.__auroraUniform = null
      proto.getUniformLocation = function(program, name) { const result = loc.call(this, program, name); if (result) names.set(result, name); return result }
      proto.uniform1f = function(location, value) { if (names.get(location) === 'uAurora') window.__auroraUniform = value; return uniform.call(this, location, value) }
      proto.uniform3f = function(location, x, y, z) { if (names.get(location) === 'uPrecip') window.__precip = [x, y, z]; return uniform3.call(this, location, x, y, z) }
      globalThis.fetch = async () => ({ ok: false })
      document.documentElement.className = 'dark'
      Object.assign(document.documentElement.dataset, { shell: 'portal', hermesTheme: 'zephyr-sky' })
      document.body.innerHTML = '<div data-contrib-shell><div data-tree-group data-zone-pane="workspace"><div data-chat-surface></div></div></div>'
      const base = document.createElement('style')
      base.textContent = 'html,body,[data-contrib-shell],[data-tree-group],[data-chat-surface]{margin:0;width:100%;height:100%;background:#0a0a1a} #zephyr-aurora-stars{display:none!important}'
      document.head.appendChild(base)
      window.__storage = { weather: 'clear', skyPhase: 'night', home: false, library: false, replyGround: false }
      window.__registered = []; window.__pages = []; window.__disposers = []
      const ctx = { storage: { get: (k, fallback) => k in window.__storage ? window.__storage[k] : fallback, set: (k, v) => { window.__storage[k] = v } }, register: item => window.__registered.push(item), registerSettingsPage: item => window.__pages.push(item), onDispose: fn => window.__disposers.push(fn) }
      ;(await import('/bundle.js')).default.register(ctx)
      window.__choose = value => window.__registered.find(x => x.id === 'phase-chip').render().props.onSelect(value)
      window.__weather = value => {
        const walk = node => !node ? [] : Array.isArray(node) ? node.flatMap(walk) : typeof node === 'object' ? [node, ...walk(node.props?.children), ...walk(node.props?.action), ...walk(node.props?.below)] : []
        const row = walk(window.__pages[0].render()).find(node => node.props?.title === 'Weather')
        if (!row) throw new Error('Weather row missing')
        row.props.action.props.onValueChange(value)
      }
    })
    const waitForUniform = value => page.waitForFunction(v => window.__auroraUniform === v, value, { timeout: 8000 })
    await waitForUniform(0)
    await page.evaluate(() => { window.__initialCanvas = document.querySelector('#zephyr-gl-sky canvas') })
    const night = PNG.sync.read(await page.screenshot()).data
    await page.evaluate(() => window.__choose('aurora'))
    await waitForUniform(1)
    assert.equal(await page.evaluate(() => document.querySelector('#zephyr-gl-sky canvas') === window.__initialCanvas), true)
    const aurora = PNG.sync.read(await page.screenshot()).data
    let changed = 0
    for (let i = 0; i < night.length; i += 4) {
      if (Math.abs(night[i] - aurora[i]) + Math.abs(night[i + 1] - aurora[i + 1]) + Math.abs(night[i + 2] - aurora[i + 2]) >= 15) changed++
    }
    assert.ok(changed > night.length / 4 * 0.05, `Aurora curtains should be visible in Portal conversation (${changed} pixels changed)`)
    await page.evaluate(() => window.__choose('sky:night'))
    await waitForUniform(0)
    await page.evaluate(() => window.__weather('storm'))
    await page.evaluate(() => { window.__choose('aurora'); window.__choose('aurora'); window.__choose('sky:night') })
    await waitForUniform(0)
    assert.equal(await page.evaluate(() => window.__storage.weather), 'storm')
    await page.waitForFunction(() => window.__precip?.[0] > 0.05, null, { timeout: 8000 })
    assert.equal(await page.evaluate(() => document.querySelector('#zephyr-gl-sky canvas') === window.__initialCanvas), true)
    await page.evaluate(() => window.__disposers.forEach(fn => fn()))
  } finally { await browser.close() }
})
