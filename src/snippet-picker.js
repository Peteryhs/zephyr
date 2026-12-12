import { host } from '@hermes/plugin-sdk'
import { templateKeys, fillTemplate, templateError, previewTemplate } from './templates.js'

// A native modal lives in the top layer, outside Portal's clipping and layout.
// No editor, draft or field values are copied to the DOM as HTML.
export const PICKER_CSS = `
.zf-bookmark { display:inline-grid; place-items:center; background:transparent; border:0; border-radius:8px; padding:6px; cursor:pointer; color:var(--zf-ink-2,currentColor) }
.zf-bookmark:hover,.zf-bookmark[aria-expanded=true] { background:var(--zf-hover,#9ebfff28); color:var(--zf-ink-0,currentColor) }
@container chat-stage (max-width:35rem) { .zf-bookmark { display:none } }
.zf-picker, .zf-template-tools {
  --ink:var(--zf-ink-0,var(--ui-text-primary,CanvasText));
  --muted:var(--zf-ink-2,var(--ui-text-secondary,GrayText));
  --line:var(--zf-edge,var(--ui-border,#8885));
  --wash:color-mix(in srgb,currentColor 7%,transparent);
  --accent:var(--zf-highlight,var(--ui-accent,#a6cafd));
  color:var(--ink); font-size:.85rem; line-height:1.45; overflow-wrap:anywhere;
}
.zf-picker { position:fixed; inset:auto; margin:0; box-sizing:border-box; padding:.5rem; width:min(22rem,100vw - 1rem); max-height:calc(100dvh - 1rem);
  border:1px solid var(--line); border-radius:14px; background:var(--zf-m-solid,var(--ui-bg-primary,Canvas));
  background-image:linear-gradient(145deg,color-mix(in srgb,var(--accent) 8%,transparent),transparent 75%);
  box-shadow:0 1rem 3rem #0005,0 2px 8px #0003; overflow:auto; overscroll-behavior:contain; -webkit-app-region:no-drag }
.zf-picker::backdrop { background:transparent }
.zf-picker[data-mode=edit] { width:min(32rem,100vw - 1rem) }
.zf-picker[data-mode=edit]::backdrop { background:#06091266 }
.zf-picker :is(button,select,input,textarea),.zf-template-tools :is(button,input) { font:inherit; color:inherit; border:1px solid transparent; border-radius:8px; background:transparent; min-width:0; box-sizing:border-box }
.zf-picker :is(select,input:not([type=checkbox]),textarea),.zf-template-tools input[type=search] { display:block; width:100%; padding:.45rem .6rem; border-color:var(--line); background:var(--wash) }
.zf-picker option { color:var(--ink); background:var(--zf-m-solid,Canvas) }
.zf-picker :is(input,textarea)::placeholder { color:var(--muted) }
.zf-picker textarea { resize:vertical; min-height:4rem }
.zf-picker :is(button,select),.zf-template-tools button { cursor:pointer }
.zf-picker button,.zf-template-tools button { display:inline-flex; gap:.55rem; align-items:center; padding:.4rem .55rem; text-align:left }
.zf-picker button[hidden] { display:none }
.zf-picker button:hover,.zf-template-tools button:hover { background:var(--wash) }
.zf-picker :focus-visible,.zf-template-tools :focus-visible { outline:1px solid var(--accent); outline-offset:-1px }
.zf-picker :disabled { opacity:.52; cursor:default }
.zf-picker .zf-pick-row { width:100%; min-height:2.25rem }
.zf-picker .zf-pick-row span { white-space:nowrap; overflow:hidden; text-overflow:ellipsis }
.zf-picker svg { width:1rem; height:1rem; color:var(--accent); flex:none }
.zf-picker small { margin-left:auto; font-size:.74rem; white-space:nowrap; color:var(--muted) }
.zf-picker .zf-label { font-size:.65rem; text-transform:uppercase; letter-spacing:.12em; font-weight:600; margin:.65rem .6rem .22rem; color:var(--muted) }
.zf-picker .zf-pick-head,.zf-picker .zf-line,.zf-template-tools .zf-line { display:flex; align-items:center; flex-wrap:wrap; gap:.3rem }
.zf-picker .zf-pick-head { justify-content:space-between; font-size:1rem; font-weight:600; padding:0 .4rem .3rem }
.zf-picker .zf-pick-head strong { flex:1; min-width:0 }
.zf-picker .zf-fields { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(8.5rem,100%),1fr)); gap:.5rem }
.zf-picker .zf-fields label { min-width:0; margin:0 }
.zf-picker .zf-fields :is(input,select) { height:2.25rem; margin-top:.25rem }
.zf-picker .zf-fields :is(textarea,button) { grid-column:1/-1 }
.zf-picker[data-mode=fill] .zf-line { position:sticky; bottom:-.5rem; background:var(--zf-m-solid,var(--ui-bg-primary,Canvas)); padding-block:.35rem }
.zf-picker p:empty { display:none }
.zf-picker label { display:block; margin:.45rem 0; font-size:.79rem }
.zf-picker :is(form,.zf-form) { padding:.2rem .4rem }
.zf-picker p { margin:.4rem 0; font-size:.79rem; color:var(--muted) }
.zf-picker .zf-output { white-space:pre-wrap; max-height:9rem; overflow:auto; border-radius:8px; padding:.6rem; background:var(--wash); margin:.5rem 0 }
.zf-picker .zf-primary { background:var(--ink); color:var(--zf-m-solid,var(--ui-bg-primary,Canvas)); justify-content:center; font-weight:600; flex:1 }
.zf-picker button.zf-primary:hover { background:var(--ink); filter:brightness(.9) }
.zf-picker .zf-divide,.zf-template-tools .zf-divide { border-top:1px solid var(--line); padding-top:.45rem; margin-top:.45rem }
.zf-picker .zf-quiet,.zf-template-tools .zf-quiet { font-size:.77rem; color:var(--muted) }
.zf-template-tools { min-width:0 }
.zf-template-tools button { padding:.3rem .42rem }
.zf-template-tools .zf-use { flex:1; font-weight:550 }
`

const pickerGlyph = name => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const path = document.createElementNS(svg.namespaceURI, 'path')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('stroke', 'currentColor')
  svg.setAttribute('stroke-width', '1.6')
  svg.setAttribute('fill', 'none')
  path.setAttribute('d', {
    template: 'M7 6l-6 6 6 6M17 6l6 6-6 6M14 3l-4 18',
    text: 'M4 6h16M4 12h16M4 18h10',
    library: 'M3 4h18v16H3ZM14 4v16',
    add: 'M4 12h16M12 4v16',
  }[name])
  svg.append(path)
  return svg
}

export function createSnippetPicker({ templates, pins, format, openLibrary, dockSessions }) {
  let active = null
  const node = (tag, text, cls) => {
    const el = document.createElement(tag)
    if (text != null) el.textContent = text
    if (cls) el.className = cls
    return el
  }
  const button = (text, action, cls) => {
    const b = node('button', text, cls)
    b.type = 'button'
    b.onclick = action
    return b
  }
  const input = (value = '', placeholder = '', type = 'text') => {
    const el = node(type === 'multiline' ? 'textarea' : 'input')
    if (type !== 'multiline') el.type = type
    el.value = value
    el.placeholder = placeholder
    return el
  }
  const label = (title, control) => {
    const el = node('label', title)
    el.append(control)
    return el
  }
  const choice = (options, value) => {
    const el = node('select')
    for (const [key, text] of options) el.add(new Option(text, key))
    el.value = value
    return el
  }
  const focused = () => host.state.focusedStoredSessionId?.get?.() || host.state.focusedSessionId?.get?.() || 'new'
  const dockId = dock => {
    const s = dockSessions.get(dock)
    return s && (s.storedSessionId || s.sessionId || 'new')
  }
  const dismiss = () => active?.close()

  function open({ trigger, edit, entries, insertText } = {}) {
    dismiss()
    const scope = templates.scope()
    const dock = trigger?.closest?.('[data-slot="composer-dock"]')
    const target = dock ? dockId(dock) : focused()
    const panel = node('dialog', null, 'zf-picker')
    panel.setAttribute('aria-label', 'Snippets')
    const landing = !!trigger?.closest?.('[data-chat-landing="true"]')
    const close = () => {
      if (active?.panel !== panel) return
      active = null
      window.removeEventListener('resize', position)
      observer?.disconnect()
      panel.close()
      panel.remove()
      trigger?.setAttribute('aria-expanded', 'false')
    }
    const position = () => {
      const anchor = trigger?.closest?.('[data-slot="composer-surface"]') || trigger
      const rect = anchor?.isConnected && anchor.getBoundingClientRect()
      const width = window.innerWidth, height = window.innerHeight
      const anchored = rect && rect.width && panel.dataset.mode !== 'edit'
      const down = anchored && (landing || rect.top < 190) && height - rect.bottom > 175
      const above = anchored && !down && rect.top > 180
      const cap = down ? height - rect.bottom - 16 : above ? rect.top - 16 : height - 24
      panel.style.maxHeight = cap + 'px'
      const x = anchored ? rect.left + 5 : (width - panel.offsetWidth) / 2
      panel.style.left = Math.max(8, Math.min(x, width - panel.offsetWidth - 8)) + 'px'
      panel.style.top = (down ? rect.bottom + 8 : above ? rect.top - 8 - panel.offsetHeight : (height - panel.offsetHeight) / 2) + 'px'
    }
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(position) : null
    active = { panel, close, scope }
    const current = () => active?.panel === panel && templates.scope() === scope
    const reset = (mode, title) => {
      panel.replaceChildren()
      panel.dataset.mode = mode
      panel.setAttribute('aria-label', title)
      panel.scrollTop = 0
      if (mode !== 'pick') {
        const head = node('div', null, 'zf-pick-head')
        const stop = button('×', close)
        stop.setAttribute('aria-label', 'Close')
        head.append(node('strong', title), stop)
        panel.append(head)
      }
    }
    const focus = control => { position(); control?.focus({ preventScroll: true }) }
    const copy = async (text, status) => {
      try {
        await navigator.clipboard.writeText(text)
        status.textContent = 'Copied'
      } catch { status.textContent = 'Select the preview to copy it.' }
    }
    let busy = false
    const insert = async text => {
      if (busy || !current() || !text.trim()) return
      busy = true
      const valid = dock ? dock.isConnected && target && dockId(dock) === target : target === focused()
      let ok = false
      if (valid) {
        try {
          if (insertText) ok = await insertText(text) !== false
          else ok = await host.composer.insertText(target, text, { mode: 'block' })
        } catch {}
      }
      busy = false
      if (!current()) return
      if (ok) { close(); host.composer?.focus?.(target); return }
      reset('copy', 'Draft unavailable')
      const status = node('p', 'The original composer is no longer available. Copy your text to use it elsewhere.')
      const preview = node('div', text, 'zf-output')
      const copyButton = button('Copy', () => copy(text, status))
      panel.append(status, preview, copyButton)
      focus(copyButton)
    }

    function fill(list) {
      reset('fill', list.length === 1 ? list[0].title : 'Fill snippets')
      const form = node('form')
      const fields = node('div', null, 'zf-fields')
      form.append(fields)
      const controls = new Map()
      const groups = []
      const preview = node('div', '', 'zf-output')
      const message = node('p')
      message.setAttribute('role', 'status')
      const submit = button('Insert into draft', null, 'zf-primary')
      submit.type = 'submit'
      // Identical definitions share an input in a batch. Conflicting versions
      // stay independent and are labelled by the template that owns them.
      for (const item of list) {
        const group = new Map()
        groups.push(group)
        for (const field of item.fields || []) {
          const key = JSON.stringify(field)
          if (!controls.has(key)) {
            const { type, defaultValue = '', choices, required } = field
            const el = type === 'choice' ? choice([['', 'Choose…'], ...choices.map(v => [v, v])], defaultValue) : input(defaultValue, '', type)
            const title = field.key.replace(/[_-]/g, ' ')
            el.required = required
            el.autocomplete = 'off'
            const conflict = list.some(t => t.fields?.some(f => f.key === field.key && JSON.stringify(f) !== key))
            fields.append(label((conflict ? item.title + ' · ' : '') + title[0].toUpperCase() + title.slice(1) + (required ? '' : ' (optional)'), el))
            const cwd = host.state.cwd?.get?.()
            if (type !== 'choice' && cwd && /^(folder|workspace|project|cwd)$/i.test(field.key)) {
              const folder = cwd.split(/[\\/]/).filter(Boolean).pop()
              if (folder) fields.append(button('Use workspace folder · ' + folder, () => { el.value = folder; update() }, 'zf-quiet'))
            }
            controls.set(key, el)
          }
          group.set(field.key, controls.get(key))
        }
      }
      const update = () => {
        const results = list.map((item, i) => {
          if (!item.fields) return { text: format(item) }
          const values = Object.fromEntries([...groups[i]].map(([key, el]) => [key, el.value]))
          const result = fillTemplate(item, values)
          if (result.error) {
            // Preview partial input without recursively expanding user values.
            result.text = previewTemplate(item, values)
          }
          return result
        })
        const error = results.find(r => r.error)?.error
        message.textContent = error || ''
        preview.textContent = results.map(r => r.text).join('\n\n')
        submit.disabled = !!error || !preview.textContent.trim()
      }
      form.oninput = update
      form.onsubmit = e => { e.preventDefault(); if (!submit.disabled) void insert(preview.textContent) }
      const actions = node('div', null, 'zf-line')
      actions.append(button('Cancel', close), submit)
      form.append(node('div', 'Preview', 'zf-label'), preview, message, actions)
      panel.append(form)
      update()
      focus(controls.values().next().value || submit)
    }

    function editor(original) {
      reset('edit', original.id ? 'Edit template' : 'New template')
      const form = node('form')
      const title = input(original.title, 'Review a change')
      const body = input(original.body, 'Review {{file}} for {{focus}}.', 'multiline')
      body.rows = 4
      const fields = node('div')
      const error = node('p')
      error.setAttribute('role', 'alert')
      const records = new Map((original.fields || []).map(f => [f.key, { ...f }]))
      let keys = []
      const draw = () => {
        keys = templateKeys(body.value)
        fields.replaceChildren()
        for (const key of keys) {
          if (!records.has(key)) records.set(key, { key, type: 'text', required: true, choices: [], defaultValue: '' })
          const field = records.get(key)
          const row = node('div', null, 'zf-divide')
          const options = node('div', null, 'zf-line')
          const type = choice([['text','Text'],['multiline','Multiline'],['choice','Choice']], field.type)
          type.setAttribute('aria-label', key + ' field type')
          type.style.flex = '1'
          type.onchange = () => { field.type = type.value; draw() }
          const required = input('', '', 'checkbox')
          required.checked = field.required
          required.onchange = () => { field.required = required.checked }
          options.append(node('strong', key), type, label('Required ', required))
          row.append(options)
          if (field.type === 'choice') {
            const values = input(field.choices.join('\n'), 'One choice per line', 'multiline')
            values.oninput = () => { field.choices = values.value.split('\n').map(s => s.trim()).filter(Boolean) }
            row.append(label('Choices for ' + key, values))
          }
          const fallback = input(field.defaultValue, 'Leave blank to ask every time', field.type === 'multiline' ? 'multiline' : 'text')
          fallback.oninput = () => { field.defaultValue = fallback.value }
          row.append(label('Default for ' + key, fallback))
          fields.append(row)
        }
      }
      body.oninput = () => {
        if (templateKeys(body.value).join() !== keys.join()) draw()
      }
      const make = button('Make field', () => {
        const { selectionStart: start, selectionEnd: end } = body
        const key = body.value.slice(start, end).trim().replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^([0-9])/, '_$1') || 'field' + (keys.length + 1)
        body.setRangeText('{{' + key + '}}', start, end)
        body.focus()
        body.setSelectionRange(start + 2, start + 2 + key.length)
        draw()
      })
      const save = button('Save template', null, 'zf-primary')
      save.type = 'submit'
      const actions = node('div', null, 'zf-line zf-divide')
      actions.append(button('Cancel', close), save)
      form.onsubmit = e => {
        e.preventDefault()
        if (!current()) return
        const draft = { id: original.id, title: title.value.trim(), body: body.value, fields: keys.map(k => records.get(k)) }
        const problem = templateError(draft)
        if (problem) { error.textContent = problem; return }
        try { templates.save(draft); close() } catch (err) { error.textContent = err.message }
      }
      form.append(label('Name', title), label('Prompt', body), make,
        node('p', 'Select text to make a field, or type {{field}}. Repeated names share one answer.'),
        fields, error, actions)
      panel.append(form)
      draw()
      focus(title)
    }

    function picker() {
      reset('pick', 'Snippets')
      const search = input('', 'Search snippets', 'search')
      search.setAttribute('aria-label', 'Search snippets')
      const rows = node('div')
      const render = () => {
        const term = search.value.trim().toLowerCase()
        rows.replaceChildren()
        const addGroup = (title, list, smart) => {
          const matches = list.filter(item => [item.title, smart ? item.body : item.value].join(' ').toLowerCase().includes(term))
          if (matches.length) rows.append(node('div', title, 'zf-label'))
          for (const item of matches) {
            const b = button('', () => smart ? fill([item]) : insert(format(item)), 'zf-pick-row')
            const n = item.fields?.length
            b.append(pickerGlyph(smart ? 'template' : 'text'), node('span', item.title || item.value),
              node('small', smart ? n + (n === 1 ? ' field' : ' fields') : 'Text'))
            rows.append(b)
          }
        }
        addGroup('Templates', templates.items.get(), true)
        addGroup('Pinned', pins.get(), false)
        if (!rows.childElementCount) rows.append(node('p', term ? 'No matches' : 'Pin a snippet from a reply or create your first template.'))
      }
      const footer = node('div', null, 'zf-divide')
      const more = button('Open Snippets library', () => { close(); openLibrary() }, 'zf-pick-row zf-quiet')
      const add = button('New template', () => editor({}), 'zf-pick-row zf-quiet')
      more.prepend(pickerGlyph('library'))
      add.prepend(pickerGlyph('add'))
      footer.append(add, more)
      panel.append(search, rows, footer)
      search.oninput = render
      panel.onkeydown = e => {
        if (panel.dataset.mode !== 'pick') return
        if (e.key === 'Enter' && e.target === search) rows.querySelector('button')?.click()
        if (!['ArrowDown','ArrowUp'].includes(e.key)) return
        e.preventDefault()
        const all = [search, ...panel.querySelectorAll('button')]
        all[(all.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length].focus()
      }
      render()
      focus(search)
    }
    panel.addEventListener('cancel', e => { e.preventDefault(); close() })
    panel.addEventListener('pointerdown', e => {
      if (e.target !== panel || panel.dataset.mode !== 'pick') return
      const b = panel.getBoundingClientRect()
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) close()
    })
    panel.addEventListener('keydown', e => e.stopPropagation())
    document.body.append(panel)
    panel.showModal()
    trigger?.setAttribute('aria-expanded', 'true')
    window.addEventListener('resize', position)
    observer?.observe(panel)
    if (edit) editor(edit)
    else if (entries) fill(entries)
    else picker()
  }

  const unsubscribe = templates.items.subscribe(() => {
    if (active && templates.scope() !== active.scope) dismiss()
  })
  return { open, dispose() { unsubscribe?.(); dismiss() } }
}
