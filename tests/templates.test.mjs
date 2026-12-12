import { test } from 'node:test'
import assert from 'node:assert/strict'
import { templateKeys, templateError, fillTemplate, createTemplateStore } from '../src/templates.js'

const template = {
  title: 'Review', body: 'Review {{file}} for {{focus}}. Again {{file}}.',
  fields: [
    { key: 'file', type: 'text', required: true, defaultValue: '', choices: [] },
    { key: 'focus', type: 'choice', required: true, defaultValue: 'Correctness', choices: ['Correctness', 'Accessibility'] },
  ],
}

function atom(initial) {
  let value = initial
  const listeners = new Set()
  return { get: () => value, set: next => { value = next; for (const listener of listeners) listener(next) }, subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener) } }
}

test('finds unique fields, respects escaped braces, and substitutes literal values once', () => {
  const item = { ...template, body: String.raw`\{{file}} {{file}} {{file}} {{focus}} { code }`, fields: template.fields }
  assert.deepEqual(templateKeys(item.body), ['file', 'focus'])
  assert.deepEqual(fillTemplate(item, { file: '{{focus}}', focus: 'Accessibility' }), { text: '{{file}} {{focus}} {{focus}} Accessibility { code }', error: '' })
  assert.deepEqual(fillTemplate(template, { file: 'src/a.js' }), { text: 'Review src/a.js for Correctness. Again src/a.js.', error: '' })
})

test('validates definitions, required fields, types and choice values', () => {
  assert.match(fillTemplate(template, {}).error, /file.*required/)
  assert.match(fillTemplate(template, { file: 'a\nb' }).error, /single line/)
  assert.match(fillTemplate(template, { file: 'a', focus: 'Other' }).error, /valid option/)
  assert.match(templateError({ ...template, fields: [template.fields[0], template.fields[0]] }), /more than once/)
  assert.match(templateError({ ...template, fields: [template.fields[0]] }), /Define field focus/)
  assert.match(templateError({ ...template, fields: [template.fields[0], { ...template.fields[1], defaultValue: 'Other' }] }), /one of its choices/)
  const multiline = { title: 'Report', body: '{{detail}}', fields: [{ key: 'detail', type: 'multiline', required: false, defaultValue: 'First\nSecond' }] }
  assert.equal(fillTemplate(multiline).text, 'First\nSecond')
  assert.equal(fillTemplate(multiline, { detail: '' }).text, '')
})

test('stores definitions per connection and profile and reacts to switches', () => {
  const data = new Map()
  const storage = { get: (key, fallback) => data.has(key) ? data.get(key) : fallback, set: (key, value) => data.set(key, structuredClone(value)) }
  const connectionId = atom('one')
  const profile = atom('a')
  const store = createTemplateStore({ storage, atom, host: { state: { connectionId, profile } } })
  const firstScope = store.scope()
  const saved = store.save({ ...template, values: { file: 'private entry' } })
  assert.equal(store.items.get().length, 1)
  assert.equal(JSON.stringify([...data.values()]).includes('private entry'), false)
  store.save({ ...saved, title: 'Updated' })
  assert.equal(store.items.get().length, 1)
  profile.set('b')
  assert.notEqual(store.scope(), firstScope)
  assert.deepEqual(store.items.get(), [])
  store.save(template)
  connectionId.set('two')
  assert.deepEqual(store.items.get(), [])
  connectionId.set('one')
  profile.set('a')
  assert.equal(store.items.get()[0].title, 'Updated')
  store.remove(saved.id)
  assert.deepEqual(store.items.get(), [])
  store.dispose()
  profile.set('b')
  assert.deepEqual(store.items.get(), [])
})
