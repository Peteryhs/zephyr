import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { loadBrowserTools } from './browser-fixture.mjs'

const tools = loadBrowserTools()

test('scene layers move during the wait and take distinct paths through a reply', { skip: !tools?.PNG }, async () => {
  const browser = await tools.chromium.launch({ ...tools.launchOptions, args: ['--no-sandbox'] })
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 640 }, reducedMotion: 'no-preference' })
    await page.setContent(`<!doctype html><style>
      body { margin:0; background:#101020 }
      [data-chat-surface] { position:relative; height:100vh }
    </style><div data-chat-surface></div>`)
    const source = await readFile(new URL('../src/atmosphere.js', import.meta.url), 'utf8')
    await page.addScriptTag({ content: source.replace("import { host } from '@hermes/plugin-sdk'", 'const host = {}').replace('export function', 'function') })
    await page.evaluate(() => {
      const atom = value => {
        const subs = new Set()
        return { get: () => value, set(v) { value = v; subs.forEach(fn => fn()) }, subscribe(fn) { subs.add(fn); return () => subs.delete(fn) } }
      }
      const awaitingResponse = atom(true)
      host.state = { awaitingResponse, busy: atom(true) }
      window.controller = createAtmosphere({ appearance: atom('aurora') })
    })
    const detail = page.locator('#zf-atmosphere')
    await page.waitForFunction(() => document.querySelector('#zf-atmosphere')?.dataset.moving === 'true')
    const wait = await detail.evaluate(el => {
      const phases = [0, 2000].map(ms => {
        for (const a of el.getAnimations({ subtree: true })) {
          if (a.animationName === 'zf-atmosphere-gather') a.currentTime = ms
        }
        const style = getComputedStyle(el, '::after')
        return [style.translate, style.animationPlayState]
      })
      host.state.awaitingResponse.set(false)
      el.style.transition = 'none'
      return phases
    })
    assert.notEqual(wait[0][0], wait[1][0])
    assert.equal(wait[1][1], 'running, paused')

    const pose = (scene, ms) => detail.evaluate((el, { scene, ms }) => {
      el.dataset.scene = scene
      for (const a of el.getAnimations({ subtree: true })) {
        a.pause()
        // Compare just the reply motion after the waiting animation has settled.
        a.currentTime = a.animationName === 'zf-atmosphere-gather' ? 8000 : ms
      }
      return [getComputedStyle(el, '::before'), getComputedStyle(el, '::after'), getComputedStyle(el.firstChild)]
        .map(s => s.transform)
    }, { scene, ms })
    for (const scene of ['sky', 'glass', 'backwater', 'custom', 'aurora']) {
      const start = await pose(scene, 0)
      const sweep = await pose(scene, 2000)
      const late = await pose(scene, 10500)
      for (let i = 0; i < start.length; i++) {
        assert.notEqual(start[i], sweep[i], scene + ' initial sweep ' + i)
        assert.notEqual(sweep[i], late[i], scene + ' return ' + i)
      }
    }

    // Track the actual violet light, not just the transform of a transparent layer.
    const band = async ms => {
      await pose('aurora', ms)
      const { data, width, height } = tools.PNG.sync.read(await page.screenshot())
      let mass = 0, weightedX = 0
      for (let y = 0; y < height; y++) for (let x = 0; x < width * .6; x++) {
        const i = (y * width + x) * 4
        if (x >= width * .44 && data[i + 2] !== 32) assert.fail('Light reached the centre of the reading area')
        const violet = Math.max(0, data[i] - data[i + 1] - 1)
        mass += violet
        weightedX += violet * x
      }
      assert.ok(mass > 10000, 'Violet band should be visible')
      return weightedX / mass
    }
    const from = await band(0), to = await band(2000)
    assert.ok(to - from > 80, `Violet moved from ${from} to ${to}`)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    assert.equal(await detail.evaluate(el => el.getAnimations({ subtree: true }).length), 0)
    await page.evaluate(() => window.controller.dispose())
    assert.equal(await detail.count(), 0)
  } finally { await browser.close() }
})
