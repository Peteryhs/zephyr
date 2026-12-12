import test from 'node:test'
import assert from 'node:assert/strict'
import { settingsInsetsCss } from '../src/styles/settings-insets.js'
import { loadBrowserTools } from './browser-fixture.mjs'

// Shapes and geometry from Hermes 2e0157dd93: AgentProviderSettings,
// SettingsContent, SettingsCard, global-overviews.css and page-section.css.
const hostCss = `
  * { box-sizing: border-box }
  body { margin: 0 }
  :root {
    --portal-settings-inset: 24px;
    --portal-card-pad-block: 8px;
    --portal-radius-settings-card: 15px;
    --ui-bg-card: #aaa;
    --portal-stroke-divider: #555;
  }
  @media (max-width: 639.98px) { :root { --portal-settings-inset: 16px } }
  .column { width: min(600px, calc(100% - 64px)); margin: 60px auto }
  h1, h3 { margin: 0 }
  .agent-settings-body [data-slot='settings-content'] { min-height: auto; overflow: visible }
  .agent-settings-body [data-slot='settings-content'] > div { height: auto; overflow: visible; padding: 0 }
  :root[data-shell='portal'] .portal-card {
    min-width: 0;
    margin-inline: calc(-1 * var(--portal-settings-inset));
    padding: var(--portal-card-pad-block) var(--portal-settings-inset);
    border: 0;
    border-radius: var(--portal-radius-settings-card);
    background: var(--ui-bg-card);
  }
  :where(:root[data-shell='portal'] .portal-card) { overflow: clip }
  .global-settings-card > div { margin-bottom: 0 }
  .portal-provider-list > .portal-provider-row {
    padding-block: calc(var(--portal-card-pad-block) / 2);
    padding-inline: 0;
  }
  .portal-provider-list > .portal-provider-row + .portal-provider-row { border-top: 1px solid var(--portal-stroke-divider) }
  :root[data-shell='portal'] .portal-provider-list > .portal-provider-row:not(.portal-provider-row-action) > :is(button, a) {
    width: calc(100% + 2 * var(--portal-settings-inset));
    margin-inline: calc(-1 * var(--portal-settings-inset));
    padding-inline: var(--portal-settings-inset);
    border-radius: 0;
  }
  :root[data-shell='portal'] .portal-provider-list > .portal-provider-row:not(.portal-provider-row-action, .portal-provider-row-label):first-child {
    margin-block-start: calc(-1 * var(--portal-card-pad-block)); padding-block-start: 0;
  }
  :root[data-shell='portal'] .portal-provider-list > .portal-provider-row:not(.portal-provider-row-action, .portal-provider-row-label):last-child {
    margin-block-end: calc(-1 * var(--portal-card-pad-block)); padding-block-end: 0;
  }
  .portal-provider-row > div { width: 100% }
  .grid { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 4px }
  .flex { display: flex; align-items: center; gap: 4px }
  .pr-2 { padding-right: 8px }
  .trailing-control { width: 24px; height: 24px; padding: 0 }
  .standard-row { display: flex; justify-content: space-between }
  button { display: block; border: 0; padding: 12px; background: #ccc; text-align: start }
  .global-settings-disclosure {
    margin-inline: calc(-1 * var(--portal-settings-inset));
    border: 0; border-radius: var(--portal-radius-settings-card); background: #aaa; overflow: clip;
  }
  .global-settings-disclosure > summary { padding: 12px var(--portal-settings-inset) }
`
const body = `
  <main class="column" data-page-surface>
    <h1 id="heading">Providers &amp; keys</h1>
    <p>Accounts and keys this agent uses to reach models.</p>
    <section class="agent-settings-body">
      <h3>Accounts</h3>
      <section data-slot="settings-content">
        <div>
          <div id="card" class="portal-card global-settings-card portal-provider-list">
            <div class="portal-provider-row"><button id="first"><span id="text">Nous Portal</span></button></div>
            <div class="portal-provider-row">
              <div id="connected" class="group portal-row-bleed-hover">
                <div class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1">
                  <button>Connected account</button>
                  <div class="flex items-center gap-1 pr-2"><button id="connected-control" class="trailing-control">⋯</button></div>
                </div>
              </div>
            </div>
            <div class="portal-provider-row"><button id="second">Provider</button></div>
          </div>
        </div>
      </section>
      <details id="disclosure" class="global-settings-disclosure"><summary id="summary">Advanced</summary></details>
    </section>
    <h3>Appearance</h3>
    <div id="other" class="portal-card global-settings-card"><div class="standard-row"><span id="other-text">Theme</span><button id="standard-control" class="trailing-control">⋯</button></div></div>
  </main>
`

for (const [width, inset] of [[1024, 24], [600, 16]]) {
  test(`provider bands fill the card at ${width}px`, async t => {
    const browserTools = loadBrowserTools()
    if (!browserTools) { t.skip('Playwright and pngjs are unavailable'); return }
    const browser = await browserTools.chromium.launch({ headless: true, ...browserTools.launchOptions })
    try {
      const page = await browser.newPage({ viewport: { width, height: 720 } })
      const measure = async css => {
        await page.setContent(`<html data-shell="portal" data-hermes-theme="zephyr-sky" data-zf-chrome="on"><style>${hostCss}${css}</style><body>${body}</body></html>`)
        return page.evaluate(() => Object.fromEntries(
          ['heading', 'card', 'first', 'second', 'text', 'disclosure', 'summary', 'other', 'other-text', 'connected-control', 'standard-control', 'connected'].map(id => {
            const rect = document.getElementById(id).getBoundingClientRect()
            return [id, { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom }]
          })
        ))
      }
      const before = await measure('')
      const after = await measure(settingsInsetsCss().join('\n'))
      assert.equal(before.connected.top - before.first.bottom, 9)
      assert.equal(after.connected.top - after.first.bottom, 1)
      assert.equal(before['connected-control'].right, before['standard-control'].right - 8)
      assert.equal(after['connected-control'].right, after['standard-control'].right)
      assert.equal(after['connected-control'].right - after['connected-control'].left, 24)
      assert.equal(before['connected-control'].right - before['connected-control'].left, 24)
      for (const id of ['first', 'second', 'disclosure', 'summary', 'other']) {
        assert.equal(after[id].left, after.card.left, `${id} left`)
        assert.equal(after[id].right, after.card.right, `${id} right`)
      }
      assert.equal(after.first.top, after.card.top)
      assert.equal(after.second.bottom, after.card.bottom)
      assert.equal(after.heading.left - after.card.left, inset)
      assert.equal(after.card.right - after.heading.right, inset)
      assert.equal(after.text.left, after.heading.left)
      assert.equal(after['other-text'].left, after.heading.left)
    } finally { await browser.close() }
  })
}
