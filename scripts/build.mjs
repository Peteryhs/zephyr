/* Assemble Zephyr's single-file ES module bundle `plugin.js` from the editable
   source modules in src/, plus the generated sky/ and recents/ engines.

     node scripts/build.mjs                                                      */
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSkyBlock } from './build-sky.mjs'
import { buildRecentsBlock } from './build-recents.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const SRC = join(root, 'src')
const PLUGIN = join(root, 'plugin.js')

export const ALLOWED_IMPORTS = new Set([
  '@hermes/plugin-sdk',
  'react',
  'react/jsx-runtime',
  'react/jsx-dev-runtime',
])

export const SRC_ORDER = [
  'constants.js',
  'storage.js',
  'material.js',
  'reply-legibility.js',
  'solar.js',
  'schedule.js',
  'dom-changes.js',
  'preview-shim.js',
  'styles/past-exchanges.js',
  'styles/settings-insets.js',
  'styles/portal-menus.js',
  'styles/portal.js',
  'styles/classic.js',
  'styles/appearance.js',
  'styles/motion.js',
  '__SKY_ENGINE__',
  'sky-driver.js',
  'files.js',
  'agent-light.js',
  'atmosphere.js',
  'focus-mode.js',
  'wide-sidebar.js',
  'templates.js',
  'snippet-picker.js',
  'snippets.js',
  '__RECENTS__',
  'home.js',
  'status-chip.js',
  'settings.js',
  'index.js',
]

const IMPORT_RE = /^import\s+(?:(\*\s+as\s+[A-Za-z_$][\w$]*)|([A-Za-z_$][\w$]*)(?:\s*,\s*\{([\s\S]*?)\})?|\{([\s\S]*?)\})\s+from\s+['"]([^'"]+)['"]\s*;?[ \t]*\r?\n?/gm
const SIDE_EFFECT_IMPORT_RE = /^import\s+['"]([^'"]+)['"]\s*;?[ \t]*\r?\n?/gm

function recordImport(bucket, { namespaceName, defaultName, namedList }, file) {
  if (namespaceName) {
    if (bucket.namespace && bucket.namespace !== namespaceName) {
      throw new Error(`conflicting namespace import for ${bucket.specifier} in ${file}: ${bucket.namespace} vs ${namespaceName}`)
    }
    bucket.namespace = namespaceName
  }
  if (defaultName) {
    if (bucket.defaultName && bucket.defaultName !== defaultName) {
      throw new Error(`conflicting default import for ${bucket.specifier} in ${file}: ${bucket.defaultName} vs ${defaultName}`)
    }
    bucket.defaultName = defaultName
  }
  if (namedList) {
    for (const rawPart of namedList.split(',')) {
      const part = rawPart.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').trim()
      if (!part) continue
      bucket.named.add(part.replace(/\s+/g, ' '))
    }
  }
}

function formatImports(buckets) {
  const order = ['@hermes/plugin-sdk', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react']
  const lines = []
  for (const specifier of order) {
    const b = buckets.get(specifier)
    if (!b) continue
    if (b.namespace) {
      lines.push(`import ${b.namespace} from '${specifier}'`)
    }
    if (b.defaultName && b.named.size) {
      lines.push(`import ${b.defaultName}, { ${[...b.named].sort().join(', ')} } from '${specifier}'`)
    } else if (b.defaultName) {
      lines.push(`import ${b.defaultName} from '${specifier}'`)
    } else if (b.named.size) {
      lines.push(`import { ${[...b.named].sort().join(', ')} } from '${specifier}'`)
    }
  }
  return lines.join('\n')
}

function processSource(file, raw, importBuckets) {
  let code = raw.replace(/\r\n/g, '\n')
  const isEntry = file === 'index.js'

  code = code.replace(SIDE_EFFECT_IMPORT_RE, (full, specifier) => {
    if (specifier.startsWith('.')) return ''
    throw new Error(`Disallowed side-effect import "${specifier}" in src/${file}`)
  })

  code = code.replace(IMPORT_RE, (full, nsClause, defName, defNamed, onlyNamed, specifier) => {
    if (specifier.startsWith('.')) return ''
    if (!ALLOWED_IMPORTS.has(specifier)) {
      throw new Error(`Disallowed external import "${specifier}" in src/${file}`)
    }
    if (!importBuckets.has(specifier)) {
      importBuckets.set(specifier, { specifier, namespace: null, defaultName: null, named: new Set() })
    }
    recordImport(importBuckets.get(specifier), {
      namespaceName: nsClause ? nsClause.replace(/\s+/g, ' ').trim() : null,
      defaultName: defName || null,
      namedList: defNamed || onlyNamed || null,
    }, `src/${file}`)
    return ''
  })

  if (!isEntry && /^export\s+default\b/m.test(code)) {
    throw new Error(`Only src/index.js may use export default (found in src/${file})`)
  }
  code = code
    .replace(/^export\s+\{[^}]*\}\s+from\s+['"][^'"]*['"]\s*;?[ \t]*\n?/gm, '')
    .replace(/^export\s+\{[^}]*\}\s*;?[ \t]*\n?/gm, '')
    .replace(/^export\s+(?=(const|let|var|function|class|async)\b)/gm, '')

  return code.trim()
}

export async function assemblePlugin() {
  const importBuckets = new Map()
  const decls = {}
  const sections = []
  let skyInfo = null
  let recentsInfo = null

  for (const item of SRC_ORDER) {
    if (item === '__SKY_ENGINE__') {
      skyInfo = await buildSkyBlock()
      decls.SKY_ENGINE = '__SKY_ENGINE__'
      sections.push(skyInfo.block)
      continue
    }
    if (item === '__RECENTS__') {
      recentsInfo = await buildRecentsBlock()
      decls.RECENTS = '__RECENTS__'
      sections.push(recentsInfo.block)
      continue
    }

    const raw = await readFile(join(SRC, item), 'utf8')
    const body = processSource(item, raw, importBuckets)
    for (const m of body.matchAll(/^(?:const|let|var|function|async\s+function|class)\s+([A-Za-z_$][\w$]*)/gm)) {
      const name = m[1]
      if (decls[name]) {
        throw new Error(`duplicate top-level declaration "${name}": ${decls[name]} and src/${item}`)
      }
      decls[name] = `src/${item}`
    }
    sections.push(`/* ── src/${item} ${'─'.repeat(Math.max(1, 66 - item.length))} */\n${body}`)
  }

  const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
  const header = `/* Zephyr v${version} for Hermes Desktop Portal.
   Standalone plugin module. Gruvbox uses assets/backwater.jpg.

   GENERATED by scripts/build.mjs from src/*.js, sky/*.js and recents/engine.js.
   Edit modular sources under src/, sky/, or recents/ and run \`npm run build\`. */`

  const importsText = formatImports(importBuckets)
  const output = `${header}\n${importsText}\n\n${sections.join('\n\n')}\n`
  return {
    output,
    moduleCount: SRC_ORDER.length - 2,
    declCount: Object.keys(decls).length,
    skyInfo,
    recentsInfo,
  }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const { output, moduleCount, declCount, skyInfo, recentsInfo } = await assemblePlugin()
  await writeFile(PLUGIN, output, 'utf8')
  console.log(
    `built plugin.js: ${Buffer.byteLength(output, 'utf8')} bytes ` +
    `(${moduleCount} src modules, ${skyInfo.moduleCount} sky modules, ${recentsInfo.exportCount} recents exports, ${declCount} declarations)`
  )
}
