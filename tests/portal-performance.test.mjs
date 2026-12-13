import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { assemblePlugin } from '../scripts/build.mjs'
import { loadBrowserTools } from './browser-fixture.mjs'

const tools = loadBrowserTools()
const fixture = name => readFile(new URL(`./node_modules/${name}`, import.meta.url), 'utf8')

test('streaming leaves the sidebar and document alone, while controls respond to real state changes', { skip: !tools, timeout: 60000 }, async () => {
  const { chromium, launchOptions } = tools
  const { output } = await assemblePlugin()
  const scripts = {
    '/bundle.js': output.replaceAll("'@hermes/plugin-sdk'", "'/sdk.js'").replaceAll("'react/jsx-runtime'", "'/jsx.js'").replaceAll("'react'", "'/react.js'"),
    '/sdk.js': await fixture('@hermes/plugin-sdk/index.js'),
    '/jsx.js': await fixture('react/jsx-runtime.js'),
    '/react.js': await fixture('react/index.js'),
  }
  const browser = await chromium.launch({ ...launchOptions, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'no-preference' })
    await page.route('http://perf.test/**', r => {
      const body = scripts[new URL(r.request().url()).pathname]
      return r.fulfill(body ? { body, contentType: 'text/javascript' } : { body: '<!doctype html><html></html>', contentType: 'text/html' })
    })
    await page.goto('http://perf.test/')
    await page.evaluate(async () => {
      Object.defineProperty(document, 'hasFocus', { value: () => true })
      window.fetch = async () => ({ ok: false })
      Object.assign(document.documentElement.dataset, { shell: 'portal', hermesTheme: 'zephyr-sky' })
      document.body.innerHTML = `
        <aside data-tree-group data-zone-pane="sessions" style="width:300px"></aside>
        <div data-chat-surface>
          <div data-slot="aui_thread-content"><div data-slot="aui_message-group" id="stream"></div></div>
          <div data-slot="composer-bounds"><div data-slot="composer-surface" id="composer"></div></div>
        </div>`
      const store = { weather: 'partly', skyPhase: 'day', home: false, library: false, replyGround: false }
      window.disposers = []
      ;(await import('/bundle.js')).default.register({
        storage: { get: (k, fallback) => store[k] ?? fallback, set: (k, v) => { store[k] = v } },
        register() {}, registerSettingsPage() {}, onDispose: fn => disposers.push(fn),
      })
      window.state = (await import('/sdk.js')).host.state
      state.busy.set(true)
    })
    await page.waitForFunction(() => document.documentElement.dataset.zfActivity && document.getElementById('composer').style.getPropertyValue('--zf-work-breath'))
    const counts = await page.evaluate(async () => {
      const sidebar = document.querySelector('aside'), stream = document.getElementById('stream')
      const reads = { geometry: 0, queries: 0 }
      const restore = []
      for (const [obj, method, key] of [[sidebar, 'getClientRects', 'geometry'], [sidebar, 'getBoundingClientRect', 'geometry'],
        [document, 'querySelector', 'queries'], [document, 'querySelectorAll', 'queries']]) {
        const fn = obj[method]
        obj[method] = function (...args) { reads[key]++; return fn.apply(this, args) }
        restore.push(() => { obj[method] = fn })
      }
      for (let i = 0; i < 5; i++) {
        const em = document.createElement('em')
        em.textContent = 'more'
        stream.append('text', em)
        await new Promise(r => setTimeout(r, 70))
      }
      restore.forEach(fn => fn())
      return reads
    })
    assert.deepEqual(counts, { geometry: 0, queries: 0 })
    await page.evaluate(() => {
      document.getElementById('stream').insertAdjacentHTML('beforeend', '<section><div data-slot="tool-approval-card"></div></section>')
    })
    await page.waitForFunction(() => document.querySelector('[data-zf-agent="attention"]') && !document.documentElement.dataset.zfActivity)
    assert.equal(await page.evaluate(() => document.getElementById('composer').style.getPropertyValue('--zf-work-breath')), '')
    await page.evaluate(() => {
      const old = document.querySelector('aside')
      old.replaceWith(old.cloneNode())
      document.querySelector('aside').removeAttribute('data-zf-arc-col')
      document.querySelector('section').remove()
    })
    await page.waitForFunction(() => document.querySelector('aside[data-zf-arc-col]') && document.querySelector('[data-zf-agent="working"]'))
    await page.evaluate(() => disposers.forEach(fn => fn()))
  } finally { await browser.close() }
})
