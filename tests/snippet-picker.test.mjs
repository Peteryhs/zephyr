import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { loadBrowserTools } from './browser-fixture.mjs'

const tools = loadBrowserTools()
test('Portal bookmark, template editor, scoped shelf and safe draft insertion', { skip: !tools, timeout: 45000 }, async () => {
  const browser = await tools.chromium.launch({ headless: true, ...tools.launchOptions, args: ['--no-sandbox'] })
  try {
    const page = await browser.newPage({ viewport: { width: 920, height: 760 } })
    const fixture = name => readFile(new URL('./node_modules/' + name, import.meta.url), 'utf8')
    const bundle = (await readFile(new URL('../plugin.js', import.meta.url), 'utf8'))
      .replaceAll("'@hermes/plugin-sdk'", "'/sdk.js'").replaceAll("'react/jsx-runtime'", "'/jsx.js'").replaceAll("'react'", "'/react.js'")
    const files = { '/plugin.js': bundle + '\nexport {createSnippetsController, ensureSnippetStyle}', '/sdk.js': await fixture('@hermes/plugin-sdk/index.js'),
      '/jsx.js': await fixture('react/jsx-runtime.js'), '/react.js': await fixture('react/index.js') }
    await page.route('http://picker.test/**', route => {
      const source = files[new URL(route.request().url()).pathname]
      return route.fulfill(source ? { body: source, contentType: 'text/javascript' } : { body: '<!doctype html><body></body>', contentType: 'text/html' })
    })
    await page.goto('http://picker.test/')
    page.setDefaultTimeout(3500)
    await page.evaluate(async () => {
      const { host, atom } = await import('/sdk.js')
      const { createSnippetsController, ensureSnippetStyle } = await import('/plugin.js')
      document.body.innerHTML = `<main data-chat-surface data-chat-landing="true" style="container:chat-stage/size;height:700px">
        <div data-slot="composer-dock" style="position:absolute;top:45%;left:8px">
          <div data-slot="composer-surface" style="height:54px"><button id="bookmark">Snippets</button></div>
        </div></main>`
      const registered = []
      const data = {}
      const ctx = { storage: { get: (key, fallback) => data[key] ?? fallback, set: (key,v) => { data[key] = v } }, register: c => registered.push(c) }
      ensureSnippetStyle()
      const controller = createSnippetsController({ ctx, atom, library: atom(true), isDisposed: () => false })
      const dock = document.querySelector('[data-slot=composer-dock]')
      controller.dockSessions.set(dock, { storedSessionId: 'tile-one' })
      const button = document.querySelector('#bookmark')
      const contribution = registered.find(c => c.area === 'composer.leading').render().props
      button.className = contribution.className
      button.onclick = contribution.onClick
      Object.assign(window, { controller, dock, host, registered, data })
    })
    const click = text => page.getByText(text, { exact: true }).click()
    await click('Snippets')
    const bounds = await page.locator('dialog').boundingBox()
    assert.ok(bounds.y > (await page.locator('[data-slot=composer-surface]').boundingBox()).y + 54)
    await click('New template')
    await page.getByLabel('Name', { exact: true }).fill('Review')
    await page.getByLabel('Prompt').fill('Review {{file}} for {{focus}}. Test {{file}}.')
    await page.getByLabel('focus field type').selectOption('choice')
    await page.getByLabel('Choices for focus').fill('Clarity\nCorrectness')
    await page.getByLabel('Default for focus').fill('Clarity')
    await click('Save template')
    await page.evaluate(() => {
      const t = controller.templates.items.get()[0]
      controller.shelfAdd('below', { type: 'template', id: t.id })
      controller.templates.save({ ...t, title: 'Review changes' })
      host.state.focusedStoredSessionId.set('other-chat')
    })
    await click('Snippets')
    await page.getByPlaceholder('Search snippets').fill('changes')
    await page.keyboard.press('Enter')
    assert.equal(await page.locator('form input').count(), 1)
    await page.getByLabel('File', { exact: true }).fill('private-input.js')
    await page.getByRole('combobox', { name: 'Focus' }).selectOption('Correctness')
    await click('Insert into draft')
    assert.deepEqual(await page.evaluate(() => window.__composerInserts), [
      {sessionId: 'tile-one', text: 'Review private-input.js for Correctness. Test private-input.js.', opts: { mode: 'block' }},
    ])
    assert.doesNotMatch(await page.evaluate(() => JSON.stringify(data)), /private-input/)
    await page.evaluate(() => {
      document.querySelector('main').dataset.chatLanding = 'false'
      dock.style.top = '90%'
    })
    await click('Snippets')
    const upper = await page.locator('dialog').boundingBox()
    assert.ok(upper.y + upper.height < (await page.locator('[data-slot=composer-surface]').boundingBox()).y)
    await click('Review changes')
    await page.getByLabel('File', {exact:true}).fill('second.js')
    await page.evaluate(() => controller.dockSessions.set(dock, { storedSessionId: 'replacement' }))
    await click('Insert into draft')
    assert.equal(await page.getByText('Draft unavailable').count(), 1)
    assert.equal(await page.evaluate(() => window.__composerInserts.length), 1)
    await page.keyboard.press('Escape')
    await page.setViewportSize({ width: 330, height: 520 })
    assert.equal(await page.locator('#bookmark').isVisible(), false)
    await page.evaluate(() => registered.find(c => c.area === 'composer.attachments').data.run({ insertText: value => { window.lastInserted = value } }))
    await click('Review changes')
    assert.equal(await page.locator('dialog').evaluate(el => el.scrollWidth <= el.clientWidth), true)
    await page.evaluate(() => host.state.profile.set('another'))
    assert.equal(await page.locator('dialog').count(), 0)
    assert.equal(await page.evaluate(() => controller.shelf.get().below.length), 0)
    assert.equal(await page.evaluate(() => { host.state.profile.set('default'); return controller.shelf.get().below.length }), 1)
    await page.evaluate(() => controller.dispose())
  } finally { await browser.close() }
})
