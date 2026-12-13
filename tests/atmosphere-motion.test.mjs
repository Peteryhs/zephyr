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
