// Smart Snippets are opt-in: only saved template bodies are scanned for fields.
const TEMPLATE_KEY_RE = /^[A-Za-z_][A-Za-z0-9_-]*$/
const TEMPLATE_STORE_PREFIX = 'smartTemplates.v1:'

// A backslash escapes a brace (or another backslash). Values are appended after
// scanning, so braces in a value can never become a second substitution.
function scanTemplate(body, onField) {
  let out = ''
  const source = typeof body === 'string' ? body : ''
  for (let i = 0; i < source.length;) {
    if (source[i] === '\\' && /[{}\\]/.test(source[i + 1] || '')) {
      out += source[i + 1]
      i += 2
      continue
    }
    if (source.startsWith('{{', i)) {
      const end = source.indexOf('}}', i + 2)
      const key = end < 0 ? '' : source.slice(i + 2, end)
      if (TEMPLATE_KEY_RE.test(key)) {
        out += onField(key)
        i = end + 2
        continue
      }
    }
    out += source[i++]
  }
  return out
}

export function templateKeys(body) {
  const keys = []
  const seen = new Set()
  scanTemplate(body, key => {
    if (!seen.has(key)) { seen.add(key); keys.push(key) }
    return ''
  })
  return keys
}

export function templateError(template) {
  if (!template || typeof template !== 'object') return 'Template is required.'
  if (typeof template.title !== 'string' || !template.title.trim()) return 'Enter a title.'
  if (typeof template.body !== 'string' || !template.body.trim()) return 'Enter template text.'
  if (!Array.isArray(template.fields)) return 'Fields must be a list.'
  const keys = templateKeys(template.body)
  const seen = new Set()
  for (const field of template.fields) {
    if (!field || typeof field.key !== 'string' || !TEMPLATE_KEY_RE.test(field.key)) return 'Enter a valid field key.'
    if (seen.has(field.key)) return `Field ${field.key} is defined more than once.`
    seen.add(field.key)
    if (!keys.includes(field.key)) return `Field ${field.key} is not used in the template.`
    if (!['text', 'multiline', 'choice'].includes(field.type)) return `Choose a valid type for ${field.key}.`
    if (field.required != null && typeof field.required !== 'boolean') return `Required must be true or false for ${field.key}.`
    if (field.defaultValue != null && typeof field.defaultValue !== 'string') return `Default for ${field.key} must be text.`
    const fallback = field.defaultValue || ''
    if (field.type === 'text' && /[\r\n]/.test(fallback)) return `Default for ${field.key} must be a single line.`
    if (field.type === 'choice') {
      if (!Array.isArray(field.choices) || !field.choices.length || field.choices.some(c => typeof c !== 'string' || !c.trim() || /[\r\n]/.test(c)) || new Set(field.choices).size !== field.choices.length) return `Enter distinct choices for ${field.key}.`
      if (fallback && !field.choices.includes(fallback)) return `Default for ${field.key} must be one of its choices.`
    }
  }
  const missing = keys.find(key => !seen.has(key))
  return missing ? `Define field ${missing}.` : ''
}

export function previewTemplate(template, values) {
  return scanTemplate(template.body, key => Object.hasOwn(values, key) && values[key] || '{{' + key + '}}')
}

export function fillTemplate(template, values = {}) {
  const error = templateError(template)
  if (error) return { text: '', error }
  const resolved = Object.create(null)
  for (const field of template.fields) {
    const value = Object.prototype.hasOwnProperty.call(values || {}, field.key) ? values[field.key] : (field.defaultValue || '')
    if (typeof value !== 'string') return { text: '', error: `Enter text for ${field.key}.` }
    if (field.required && !value.trim()) return { text: '', error: `${field.key} is required.` }
    if (field.type === 'text' && /[\r\n]/.test(value)) return { text: '', error: `${field.key} must be a single line.` }
    if (field.type === 'choice' && value && !field.choices.includes(value)) return { text: '', error: `Choose a valid option for ${field.key}.` }
    resolved[field.key] = value
  }
  return { text: scanTemplate(template.body, key => resolved[key]), error: '' }
}

// Copy only definitions. In particular, temporary form values must never reach storage.
function cleanTemplate(template, id) {
  return {
    id, title: template.title, body: template.body,
    fields: template.fields.map(field => ({
      key: field.key, type: field.type, required: field.required === true,
      defaultValue: field.defaultValue || '',
      choices: field.type === 'choice' ? [...field.choices] : [],
    })),
  }
}

export function createTemplateStore({ storage, atom, host }) {
  const currentScope = () => JSON.stringify([
    host?.state?.connectionId?.get?.() || 'local',
    host?.state?.profile?.get?.() || 'default',
  ])
  const keyFor = scope => TEMPLATE_STORE_PREFIX + scope
  const read = scope => {
    const raw = storage.get(keyFor(scope), [])
    if (!Array.isArray(raw)) return []
    return raw.filter(item => typeof item?.id === 'string' && item.id && !templateError(item))
      .map(item => cleanTemplate(item, item.id))
  }
  let activeScope = currentScope()
  const items = atom(read(activeScope))
  let disposed = false
  const refresh = () => {
    const next = currentScope()
    if (!disposed && next !== activeScope) { activeScope = next; items.set(read(next)) }
    return next
  }
  const unsubscribers = [host?.state?.connectionId?.subscribe?.(refresh), host?.state?.profile?.subscribe?.(refresh)].filter(fn => typeof fn === 'function')
  const save = template => {
    if (disposed) throw new Error('Template store is disposed.')
    refresh()
    const error = templateError(template)
    if (error) throw new Error(error)
    const existing = items.get()
    let id = typeof template.id === 'string' && template.id ? template.id : ''
    if (!id) {
      do { id = `template-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}` } while (existing.some(item => item.id === id))
    }
    const saved = cleanTemplate(template, id)
    const index = existing.findIndex(item => item.id === id)
    const next = existing.slice()
    if (index < 0) next.push(saved)
    else next[index] = saved
    storage.set(keyFor(activeScope), next)
    items.set(next)
    return saved
  }
  const remove = id => {
    if (disposed) return
    refresh()
    const next = items.get().filter(item => item.id !== id)
    storage.set(keyFor(activeScope), next)
    items.set(next)
  }
  return { items, save, remove, scope: refresh, dispose: () => { disposed = true; unsubscribers.forEach(fn => fn()) } }
}
