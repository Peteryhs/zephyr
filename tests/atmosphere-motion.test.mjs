import test from 'node:test'
import assert from 'node:assert/strict'
import { assemblePlugin } from '../scripts/build.mjs'
import { loadBrowserTools } from './browser-fixture.mjs'

const tools = loadBrowserTools()

test('native motion advances only the selected shader clock, then coasts without rewinding', { skip: !tools, timeout: 60000 }, async () => {
  const { chromium, launchOptions } = tools
  const { output } = await assemblePlugin()
  const browser = await chromium.launch({ ...launchOptions, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 200 }, reducedMotion: 'no-preference' })
    await page.addScriptTag({ content: output.replace(/^import .*$/gm, '').replace('export default {', 'const plugin = {') +
      '\nwindow.scene = { createSky, setLookMode, skyStyleFor, WEATHER_PRESETS }' })
    const results = await page.evaluate(() => {
      const { createSky, WEATHER_PRESETS } = window.scene
      let clock = 10000, next
      Object.defineProperty(performance, 'now', { value: () => clock })
      Object.defineProperty(document, 'hasFocus', { value: () => true })
      const timer = window.setTimeout
      window.setTimeout = (fn, ...args) => {
        if (fn.name !== 'frame') return timer(fn, ...args)
        next = fn
        return 99999
      }
      const cases = [false, true].map(polar => {
        const sky = createSky({ deferFirstFrame: true, quality: 'balanced' })
        sky.setAurora(polar)
        sky.setHold(new Date(2026, 6, 15, polar ? 23 : 13, 30))
        sky.setWeather(WEATHER_PRESETS[polar ? 'clear' : 'partly'], 0, true)
        sky.setBlur(0, 0)
        sky.start()
        const gl = sky.canvas.querySelector('canvas').getContext('webgl')
        const program = gl.getParameter(gl.CURRENT_PROGRAM)
        const read = name => gl.getUniform(program, gl.getUniformLocation(program, name))
        const tick = frames => {
          for (let i = 0; i < frames; i++) { clock += 125; next() }
          const offsets = read('uSceneOffset')
          return { time: read('uTime'), offset: offsets[+polar], other: offsets[+!polar], drift: [...read('uDriftOff')] }
        }
        const normal = tick(8)
        sky.setActivity(1)
        const rise = tick(8), fast = tick(32), peak = tick(8)
        sky.setActivity(0)
        const glide = tick(8)
        sky.setActivity(0, true)
        const rest = tick(8)
        sky.dispose()
        return { polar, normal, rise, fast, peak, glide, rest }
      })
      window.setTimeout = timer
      return cases
    })
    for (const { polar, normal, rise, fast, peak, glide, rest } of results) {
      assert.equal(normal.offset, 0)
      assert.deepEqual([normal, rise, fast, peak, glide, rest].map(f => f.time), [2.5, 5, 15, 17.5, 20, 22.5])
      for (const f of [normal, rise, fast, peak, glide, rest]) assert.equal(f.other, 0)
      const extra = peak.offset - fast.offset
      assert.ok(rise.offset > 0 && rise.offset < extra)
      assert.ok(Math.abs(1 + extra / 2.5 - (polar ? 4.5 : 3.5)) < .01)
      const speed = (a, b) => Math.hypot(...a.drift.map((v, i) => v - b.drift[i]))
      assert.ok(Math.abs(speed(peak, fast) / speed(rest, glide) - (polar ? 1 : 3.5)) < .01)
      assert.ok(glide.offset > peak.offset && glide.offset - peak.offset < extra)
      assert.equal(rest.offset, glide.offset)
    }

    const picture = await page.evaluate(() => {
      const { setLookMode, skyStyleFor } = window.scene
      setLookMode('gruvbox')
      const style = document.createElement('style')
      style.textContent = skyStyleFor(new Date(), false, { backdrop: true, chrome: false })
      document.head.appendChild(style)
      const root = document.documentElement
      const read = () => {
        const css = getComputedStyle(root, '::before')
        return { scale: css.scale, filter: css.filter, image: css.backgroundImage }
      }
      const idle = read()
      root.dataset.zfActivity = 'expressive'
      document.getAnimations().forEach(animation => animation.finish())
      return { idle, busy: read(), children: document.body.childElementCount }
    })
    assert.equal(picture.children, 0)
    assert.notEqual(picture.idle.image, 'none')
    assert.equal(picture.idle.image, picture.busy.image)
    assert.equal(picture.busy.scale, '1.065')
    assert.notEqual(picture.idle.filter, picture.busy.filter)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement, '::before').scale), picture.idle.scale)
  } finally { await browser.close() }
})

test('Aurora lookup and direct rendering agree at rest and at speed, including portrait and unblurred', { skip: !tools, timeout: 60000 }, async () => {
  const { chromium, launchOptions } = tools
  const { output } = await assemblePlugin()
  const browser = await chromium.launch({ ...launchOptions, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  try {
    const page = await browser.newPage({ timezoneId: 'America/Toronto' })
    await page.addScriptTag({ content: output.replace(/^import .*$/gm, '').replace('export default {', 'const plugin = {') +
      '\nwindow.scene = { createSky, WEATHER_PRESETS }' })
    for (const [width, height, blur] of [[800, 420, 5], [360, 670, 0]]) {
      await page.setViewportSize({ width, height })
      const result = await page.evaluate(blur => {
        const { createSky, WEATHER_PRESETS } = window.scene
        const timer = window.setTimeout
        const now = performance.now.bind(performance)
        let time = 10000, next
        performance.now = () => time
        window.setTimeout = (fn, ...args) => {
          if (fn.name !== 'frame') return timer(fn, ...args)
          next = fn
          return 99999
        }
        const render = curtainCache => {
          time = 10000
          const sky = createSky({ deferFirstFrame: true, curtainCache })
          const canvas = sky.canvas.querySelector('canvas')
          const gl = canvas.getContext('webgl')
          const available = gl.getSupportedExtensions().includes('WEBGL_color_buffer_float')
          let lookups = 0
          const viewport = gl.viewport.bind(gl)
          gl.viewport = (x, y, width, height) => {
            if (height === 5) lookups++
            viewport(x, y, width, height)
          }
          sky.setAurora(true)
          sky.setWeather(WEATHER_PRESETS.clear, 0, true)
          sky.setHold(new Date(2026, 6, 15, 23, 30))
          sky.setBlur(blur, 0)
          sky.start()
          const frames = [0, 1, 1, 0].map(amount => {
            sky.setActivity(amount)
            time += 375
            next()
            const bytes = new Uint8Array(canvas.width * canvas.height * 4)
            gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
            return bytes
          })
          const error = gl.getError()
          sky.dispose()
          return { frames, lookups, error, available }
        }
        const cached = render(true), direct = render(false)
        window.setTimeout = timer
        performance.now = now
        let max = 0, motion = 0
        cached.frames.forEach((frame, i) => frame.forEach((v, j) => {
          max = Math.max(max, Math.abs(v - direct.frames[i][j]))
          if (v !== cached.frames[0][j]) motion++
        }))
        return { max, motion, cached: cached.lookups, direct: direct.lookups, available: cached.available, errors: [cached.error, direct.error] }
      }, blur)
      assert.deepEqual(result.errors, [0, 0])
      if (result.available) assert.ok(result.cached >= 4)
      assert.equal(result.direct, 0)
      assert.ok(result.motion > 0)
      assert.ok(result.max <= 1, 'maximum channel difference ' + result.max)
    }
  } finally { await browser.close() }
})
