import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, rmSync } from 'node:fs'

const pluginSource = readFileSync(new URL('../plugin.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const probeUrl = new URL('./.tmp-migration-probe.mjs', import.meta.url)
writeFileSync(
  probeUrl,
  pluginSource +
    '\nexport { migrateStorage, dedupePins, snippetLegacyId, sanitizeShelf, sanitizeSkinData, STORE_KEYS, SCHEMA_VERSION };'
)
process.on('exit', () => rmSync(probeUrl, { force: true }))
const {
  migrateStorage,
  dedupePins,
  snippetLegacyId,
  sanitizeShelf,
  sanitizeSkinData,
  STORE_KEYS,
  SCHEMA_VERSION,
} = await import(probeUrl.href)

const makeStoreCtx = initial => {
  const data = structuredClone(initial)
  const writes = []
  return {
    data,
    writes,
    ctx: {
      storage: {
        get: (k, f) => (k in data ? data[k] : f),
        set: (k, v) => {
          writes.push([k, v])
          data[k] = structuredClone(v)
        },
      },
    },
  }
}

test('migrateStorage converts legacy Glass once, sets schemaVersion after writes, and is idempotent on retry', () => {
  const { ctx, data } = makeStoreCtx({
    look: 'glass',
    glass: { ground: '#112233', accent: '#ff9900', ink: '#fefefe', tint: 0.85, thumb: 'data:image/png;base64,old' },
    glassBackdrop: 'data:image/jpeg;base64,bg',
  })
  const first = migrateStorage(ctx, 'portal')
  assert.equal(first.migratedTint, true)
  assert.equal(data.look, 'gruvbox')
  assert.equal(data.gruvboxTint.tint, 0.15)
  assert.equal(data.gruvboxTint.ground, '#112233')
  assert.equal(data[STORE_KEYS.schemaVersion], SCHEMA_VERSION)
  // Legacy rollback records remain intact on disk
  assert.equal(data.glassBackdrop, 'data:image/jpeg;base64,bg')
  assert.equal(data.glass.tint, 0.85)

  const snapshot = structuredClone(data)
  migrateStorage(ctx, 'portal')
  assert.deepEqual(data, snapshot, 're-running migration must produce the exact same state')
  assert.equal('hermes.desktop.translucency.v2' in data, false)
})

test('migrateStorage ignores legacy aurora night phasePin while recovering genuine Sky holds and keeping explicit live mode', () => {
  // Aurora stored phasePin: 'night' internally — must not force a Sky hold on upgrade
  const aur = makeStoreCtx({ aurora: true, phasePin: 'night' })
  migrateStorage(aur.ctx, 'portal')
  assert.equal(aur.data.skyPhase, undefined)

  // Non-Aurora legacy hold migrates cleanly into skyPhase
  const held = makeStoreCtx({ aurora: false, phasePin: 'dawn' })
  migrateStorage(held.ctx, 'portal')
  assert.equal(held.data.skyPhase, 'dawn')
  assert.equal(held.data.phasePin, 'dawn', 'legacy phasePin retained for rollback')

  // Explicit null (Follow the sun) wins over phasePin
  const explicitLive = makeStoreCtx({ aurora: false, skyPhase: null, phasePin: 'dusk' })
  migrateStorage(explicitLive.ctx, 'portal')
  assert.equal(explicitLive.data.skyPhase, null)
})

test('dedupePins keeps 300-char legacy IDs without collapsing distinct entries that share a prefix', () => {
  const sharedTitle = 'A'.repeat(280)
  const sharedValue = 'B'.repeat(40) // pushes slice beyond 300 chars
  const a = { title: sharedTitle, value: sharedValue + '-ONE', note: 'first' }
  const b = { title: sharedTitle, value: sharedValue + '-TWO', note: 'second', tone: 'accent', source: 'ci' }
  const dup = { ...a }

  assert.equal(snippetLegacyId(a), snippetLegacyId(b), 'first 300 chars collide deliberately')
  const out = dedupePins([a, b, dup])
  assert.equal(out.length, 2, 'identical entries collapse, colliding distinct values survive')
  assert.equal(out[0].id, snippetLegacyId(a))
  assert.notEqual(out[1].id, out[0].id)
  assert.ok(out[1].id.startsWith(out[0].id + '#'))
  assert.equal(out[1].value, b.value)
  assert.equal(out[1].source, 'ci')
  assert.equal(out[1].tone, 'accent')
})

test('migrateStorage preserves rollback keys, seeds statusPins from statusPin, and handles corrupt inputs safely', () => {
  const { ctx, data } = makeStoreCtx({
    collapseWork: false,
    turnTimes: { abc: 12000 },
    liveStarts: { def: 9000 },
    recents: { legacy1: { count: 4, turns: 5, last: 1000, days: ['2026-12-01'] } },
    statusPin: 'gateway',
    weather: 'constructor',
    quality: '__proto__',
    skin: 'corrupt-not-object',
    skinImage: 'data:image/png;base64,customPic',
    hermesTheme: 'nord',
    hermesThemes: { work: 'dracula', bad: 'zephyr-sky' },
    shelf: {
      above: [
        { type: 'status', key: 'custom-third-party', lastLabel: 'Build queue' },
        { type: 'snip', id: 's1', entry: { title: 'Port', value: '3000' } },
        { type: 'bad' },
        null,
        { type: 'status', key: 'usage' },
        { type: 'status', key: 'cwd' }, // exceeds 4 -> trimmed to 4 valid tiles total
      ],
      below: 'bad-type',
    },
  })

  const res = migrateStorage(ctx, 'portal')
  assert.equal(res.fallbackHostTheme, 'nord')
  assert.equal(data.weather, 'live')
  assert.equal(data.quality, 'balanced')
  assert.equal(data.skin.image, 'data:image/png;base64,customPic')
  assert.deepEqual(data.statusPins, [{ key: 'gateway', label: 'gateway', source: 'legacy-pin' }])
  assert.equal(data.statusPin, 'gateway', 'legacy statusPin preserved for rollback')
  assert.equal(data.collapseWork, false, 'legacy collapseWork preserved for rollback')
  assert.deepEqual(data.turnTimes, { abc: 12000 })
  assert.deepEqual(data.recents.legacy1.count, 4)
  assert.equal(data.hermesThemes.default, 'nord')
  assert.equal(data.hermesThemes.work, 'dracula')
  assert.equal('bad' in data.hermesThemes, false, 'zephyr-sky must never be recorded as a host theme')
  assert.equal(data.shelf.above.length, 4)
  assert.equal(data.shelf.above[0].lastLabel, 'Build queue')
  assert.deepEqual(data.shelf.below, [])
  assert.equal(sanitizeSkinData(null, 'data:image/png;base64,x').image, 'data:image/png;base64,x')
  assert.deepEqual(sanitizeShelf(null), { above: [], below: [] })
})
