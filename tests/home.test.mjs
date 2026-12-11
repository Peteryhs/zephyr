// The new-tab shelf is the one place suggested sessions are drawn. The sidebar
// is the host's column; a second copy there was a fourth group and a node the
// plugin had to keep re-inserting into React's list. The shelf's material is
// the theme's, not a second palette; these read the generated sheet.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const src = readFileSync(new URL('../plugin.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n')

const arrayAt = name => {
  const start = src.indexOf(`const ${name} = [`)
  assert.ok(start >= 0, `${name} not found`)
  const end = src.indexOf('\n]', start)
  assert.ok(end > start, `${name} has no end`)
  return new Function(`return ${src.slice(src.indexOf('= [', start) + 2, end + 2)}`)()
}

const home = arrayAt('HOME_CSS').join('\n')
const ruleFor = selector => {
  const at = home.indexOf(selector + ' {')
  assert.ok(at >= 0, `${selector} not found`)
  const close = home.indexOf('}', at)
  return home.slice(at, close + 1)
}

test('the sidebar carries no plugin-owned Recommended group', () => {
  for (const marker of ['zf-rec', 'recRail', 'syncRail', 'Recommended sessions']) {
    assert.equal(src.includes(marker), false, `${marker} should be gone with the sidebar rail`)
  }
})

test('the shelf is the only caller that draws the picks, and shows no regulars row', () => {
  const calls = src.match(/RECENTS\.(pickUp|regulars)\(/g) || []
  assert.deepEqual(calls, ['RECENTS.pickUp('])
  assert.equal(src.includes("'Your regulars'"), false, 'the regulars row is gone from the shelf')
})

test('the shelf lives in an always-on sheet, not in the sky sheet', () => {
  assert.match(src, /ensureHomeStyle\(\)/)
  assert.match(src, /el\.id = 'zephyr-home-style'/)
  const sky = src.slice(src.indexOf('const portalBackdropCss ='), src.indexOf('const MOTION_CSS'))
  assert.ok(sky.length > 0)
  assert.equal(sky.includes('#zf-underside-wrap'), false, 'the shelf must survive another theme or Sky off')
  assert.equal(sky.includes('#zf-home'), false, 'old fixed-body #zf-home overlay is gone')
})

test('the shelf fill and ink come from the look, with the host as fallback', () => {
  assert.match(home, /--zf-home-ink-0: var\(--zf-ink-0, var\(--ui-text-primary,/)
  assert.match(home, /--zf-home-ink-2: var\(--zf-ink-2, var\(--ui-text-secondary,/)
  assert.match(home, /--zf-home-ink-3: var\(--zf-ink-3, var\(--ui-text-tertiary,/)
  // Matte is the plugin's own flat card material: one fill, no shadow or backdrop blur.
  const matte = ruleFor("#zf-underside-wrap[data-cards='matte'] .zf-card-open")
  assert.match(matte, /background: var\(--zf-m-solid,/)
  assert.equal(/box-shadow|backdrop-filter|gradient/.test(matte), false, 'matte carries no sheen or wash')
  // Glass is the sidebar-card glass, edged and lifted.
  const glass = ruleFor("#zf-underside-wrap[data-cards='glass'] .zf-card-open")
  assert.match(glass, /background: var\(--zf-side-card, var\(--ui-widget-surface-background,/)
  assert.match(glass, /0 0 0 1px var\(--zf-edge, rgba\(255, 255, 255, 0\.08\)\)/)
  assert.match(ruleFor("#zf-underside-wrap[data-cards='glass'] .zf-card-open:hover"), /var\(--zf-side-card-hi, var\(--zf-side-card/)
  assert.equal(/14, 24, 19|#fbf1c7|#ebdbb2/.test(home), false, 'no hard-coded green or gruvbox fallbacks')
  assert.equal(home.includes('backdrop-filter'), false, 'large surfaces use material, not a live blur')
})

test('the material is a stored choice, applied on the underside container and in settings', () => {
  assert.match(src, /homeCard: 'homeCard'/)
  assert.match(src, /const homeCard = atom\(stored\(STORE_KEYS\.homeCard\) === 'glass' \? 'glass' : 'matte'\)/)
  assert.match(src, /'data-cards': cardStyle/)
  assert.match(src, /Suggestion card style/)
})

test('Portal session tabs apply scoped pill styling without overriding compact or sidebar tabs', () => {
  const portalFn = src.slice(src.indexOf('const portalChromeCss ='), src.indexOf('const classicBackdropCss ='))
  assert.match(portalFn, /\[role='tablist'\]:not\(\[data-compact='true'\]\) \[role='tab'\]\[data-tree-tab\]:not\(\[data-zone-pane='sessions'\] \*\)/)
  assert.match(portalFn, /max-width: 14rem/)
  assert.match(portalFn, /background: var\(--zf-m-tab\) !important/)
})

test('Portal and Classic code cards keep surface ladder framing without forced padding hacks', () => {
  assert.match(src, /\[data-slot='code-card'\], \[data-slot='file-diff-panel'\]/)
})

test('no plugin-drawn close button floats over the right-hand panels', () => {
  assert.equal(src.includes('zf-panel-close'), false, 'the floating X over previews and drawers is gone')
  assert.equal(src.includes('unmissable close'), false, 'and so is the block that placed it')
})

test('the underside uses plugin card radius, responsive container columns, and scroll bounds', () => {
  assert.match(ruleFor('#zf-underside-wrap .zf-card-open'), /border-radius: var\(--zf-radius, 12px\)/)
  assert.equal(home.includes('border-radius: 18px'), false)
  const root = ruleFor('#zf-underside-wrap')
  assert.match(root, /container-type: inline-size;/)
  assert.match(root, /max-height: clamp\(6\.5rem, 28vh, 15rem\);/)
  assert.match(root, /overflow-y: auto;/)
  assert.match(home, /@container \(max-width: 620px\)/)
  assert.match(home, /@container \(max-width: 360px\)/)
})

test('underside dismiss affordances work on touch without obscuring scenery', () => {
  assert.match(home, /@media \(hover: none\), \(pointer: coarse\) \{ #zf-underside-wrap \.zf-card-x \{ opacity: 0\.8; \} \}/)
  assert.doesNotMatch(ruleFor('#zf-underside-wrap .zf-card-title'), /text-shadow/)
})
