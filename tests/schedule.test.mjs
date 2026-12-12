import test from 'node:test'
import assert from 'node:assert/strict'
import { atom } from '@hermes/plugin-sdk'
import {
  createSceneSchedule, DEFAULT_RULES, RULE_LIMIT, SCENE_OPTIONS, scheduleError,
  scheduleSolar, sceneWindow,
} from '../src/schedule.js'

const daily = [
  { at: '21:00', scene: 'aurora' },
  { at: '07:00', scene: 'sky:live' },
  { at: '00:00', scene: 'gruvbox' },
  { at: '18:00', scene: 'sky:dusk' },
]
const noon = new Date(2026, 9, 15, 12)
const at = (h, m = 0) => new Date(2026, 9, 15, h, m)

test('schedule accepts the whole picker except the host theme and rejects bad data', () => {
  for (const [scene] of SCENE_OPTIONS) assert.equal(scheduleError([{ at: '23:59', scene }]), '')
  for (const bad of [null, {}, [], [null], [...daily, daily[0]], Array(RULE_LIMIT + 1).fill(daily[0]),
    [{ at: 'sunset', scene: 'hermes' }], [{ at: '11:59', scene: 'sky' }],
    ...['24:00', '1:00', '12:60', 'dawn', ''].map(value => [{ at: value, scene: 'custom' }])]) {
    assert.ok(scheduleError(bad))
  }
})

test('an unordered routine includes exact times, midnight, and the next day', () => {
  assert.equal(sceneWindow(daily, at(6, 59)).current.scene, 'gruvbox')
  assert.equal(sceneWindow(daily, at(7)).current.scene, 'sky:live')
  assert.equal(sceneWindow(daily, noon).next.scene, 'sky:dusk')
  assert.equal(sceneWindow(daily, at(23, 59)).next.time, +at(24))
  assert.equal(sceneWindow([daily[0]], at(1)).current.time, +at(-3))
})

test('solar triggers follow each calendar day, with clock times winning exact ties', () => {
  const solar = date => ({ rise: 7, set: date.getDate() === 14 ? 18.5 : 18 })
  const early = sceneWindow(DEFAULT_RULES, at(6), solar)
  assert.equal(early.current.time, +at(-6, 30))
  assert.equal(early.next.time, +at(7))
  for (const rules of [[daily[3], ...DEFAULT_RULES], [...DEFAULT_RULES, daily[3]]]) {
    assert.equal(sceneWindow(rules, at(18), solar).current.scene, 'sky:dusk')
    assert.equal(sceneWindow(rules, noon, solar).next.scene, 'sky:dusk')
  }
})

test('solar cache is local to the date and zone, with an explicit offline fallback', () => {
  const cache = { tz: 'America/Toronto', date: noon.toDateString(), rise: 5, set: 23 }
  assert.equal(scheduleSolar(noon, cache, cache.tz), cache)
  assert.notEqual(scheduleSolar(at(24), cache, cache.tz).set, 23)
  assert.notEqual(scheduleSolar(noon, cache, 'Europe/London').rise, 5)
  assert.deepEqual(scheduleSolar(noon, cache, 'Etc/UTC'), { rise: 7, set: 19, fallback: true })
})

test('DST spring gap and repeated hour each give one local occurrence', () => {
  const tz = process.env.TZ
  try {
    process.env.TZ = 'America/Toronto'
    const single = time => [{ at: time, scene: 'sky:day' }]
    const gap = sceneWindow(single('02:30'), new Date('2026-03-08T03:00:00-04:00'))
    assert.equal(gap.next.time, Date.parse('2026-03-08T03:30:00-04:00'))
    const fold = sceneWindow(single('01:30'), new Date('2026-11-01T01:15:00-05:00'))
    assert.equal(fold.current.time, Date.parse('2026-11-01T01:30:00-04:00'))
    assert.equal(fold.next.time, Date.parse('2026-11-02T01:30:00-05:00'))
  } finally {
    if (tz === undefined) delete process.env.TZ
    else process.env.TZ = tz
  }
})

test('manual picks survive reload, expire at the boundary, and stay paused in Hermes', t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: +at(17, 59) })
  const data = {}
  const storage = { get: k => data[k], set: (k, v) => { data[k] = v } }
  let scene = 'custom'
  const select = value => { scene = value }
  const create = () => createSceneSchedule({ atom, storage, currentScene: () => scene, applyScene: select })
  let run = create()
  run.sync()
  assert.equal(run.config.get().enabled, false)
  assert.deepEqual(data, {})
  run.save(true, daily)
  assert.equal(scene, 'sky:live')
  select('sky:night')
  run.sync('manual')
  run.dispose()
  run = create()
  run.sync()
  assert.equal(run.status.get().manual, true)
  assert.equal(scene, 'sky:night')
  t.mock.timers.tick(60000)
  assert.equal(scene, 'sky:dusk')
  assert.equal(run.status.get().manual, false)
  select('custom')
  run.sync('manual')
  run.resume()
  assert.equal(scene, 'sky:dusk')
  select('hermes')
  run.sync()
  t.mock.timers.tick(3 * 3600000)
  assert.equal(scene, 'hermes')
  assert.equal(run.status.get(), null)
  select('sky:live')
  run.sync()
  assert.equal(scene, 'aurora')
  t.mock.timers.setTime(+at(26))
  run.sync()
  assert.equal(scene, 'gruvbox')
  run.dispose()
  t.mock.timers.tick(24 * 3600000)
  assert.equal(scene, 'gruvbox')
})
