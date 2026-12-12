import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { stripTypeScriptTypes } from 'node:module'

const pluginPath = new URL('../plugin.js', import.meta.url)
const pluginSource = readFileSync(pluginPath, 'utf8')

const REVISIONS = [
  { name: 'Hermes v1.0.1 (1432f26)', root: '/tmp/hermes-agent-v101' },
  { name: 'Hermes main (b34a0c1)', root: '/tmp/hermes-agent-main' },
  { name: 'Hermes Desktop Portal (2e0157dd93)', root: process.env.ZEPHYR_PORTAL_SOURCE || '/tmp/hermes-agent-portal-2e0157dd93' },
]

function loadLoaderFunctions(runtimeLoaderPath) {
  const ts = readFileSync(runtimeLoaderPath, 'utf8')
  const start = ts.indexOf('const importSpecifierRe')
  const end = ts.indexOf('export function unloadRuntimePlugin', start)
  assert.ok(start > 0 && end > start, `Could not locate import scanner functions in ${runtimeLoaderPath}`)
  const tsSlice = ts.slice(start, end)
  const jsSlice = stripTypeScriptTypes(tsSlice)
  const testMap = {
    '@hermes/plugin-sdk': 'blob:test-sdk-shim',
    'react/jsx-dev-runtime': 'blob:test-react-jsx-dev-shim',
    'react/jsx-runtime': 'blob:test-react-jsx-shim',
    react: 'blob:test-react-shim',
  }
  const sdkImportMap = () => testMap
  const factory = new Function(
    'sdkImportMap',
    `${jsSlice}\nreturn { unsupportedImports, rewriteSpecifiers, codeRanges, importSpecifierRe };`
  )
  return { ...factory(sdkImportMap), testMap }
}

function parseSdkExports(sdkIndexPath, visited = new Set()) {
  const absPath = resolve(sdkIndexPath)
  if (visited.has(absPath) || !existsSync(absPath)) return new Set()
  visited.add(absPath)

  const ts = readFileSync(absPath, 'utf8')
  const exported = new Set()
  for (const m of ts.matchAll(/export\s*\{([^}]+)\}(?:\s*from\s*['"][^'"]+['"])?/gs)) {
    for (const part of m[1].split(',')) {
      const cleaned = part.trim().replace(/^type\s+/, '')
      if (!cleaned) continue
      if (part.trim().startsWith('type ')) continue
      const alias = cleaned.match(/^([A-Za-z_$][\w$]*)\s+as\s+([A-Za-z_$][\w$]*)$/)
      exported.add(alias ? alias[2] : cleaned.split(/\s+/)[0])
    }
  }
  for (const m of ts.matchAll(/export\s+(?:async\s+)?(?:const|let|var|function|class|enum)\s+([A-Za-z_$][\w$]*)/g)) {
    exported.add(m[1])
  }
  for (const m of ts.matchAll(/export\s*\*\s+as\s+([A-Za-z_$][\w$]*)\s+from/g)) {
    exported.add(m[1])
  }
  for (const m of ts.matchAll(/export\s*\*\s+from\s+['"](\.[^'"]+)['"]/g)) {
    const targetBase = resolve(dirname(absPath), m[1])
    const candidates = [targetBase, `${targetBase}.ts`, `${targetBase}.tsx`, resolve(targetBase, 'index.ts')]
    const resolvedTarget = candidates.find(c => existsSync(c))
    if (resolvedTarget) {
      for (const name of parseSdkExports(resolvedTarget, visited)) exported.add(name)
    }
  }
  return exported
}

test('plugin.js stays well within Hermes 16 MiB complete-source reader budget', () => {
  const bytes = Buffer.byteLength(pluginSource, 'utf8')
  assert.ok(bytes > 0 && bytes < 16 * 1024 * 1024, `Unexpected bundle size: ${bytes}`)
})

for (const rev of REVISIONS) {
  test(`${rev.name} runtime-loader scanner/rewriter accepts plugin.js and rewrites all imports cleanly`, t => {
    const loaderPath = `${rev.root}/apps/desktop/src/contrib/runtime-loader.ts`
    const sdkPath = `${rev.root}/apps/desktop/src/sdk/index.ts`
    if (!existsSync(loaderPath) || !existsSync(sdkPath)) {
      t.skip(`${rev.root} checkout not present on this machine`)
      return
    }

    const { unsupportedImports, rewriteSpecifiers, testMap } = loadLoaderFunctions(loaderPath)
    const bad = unsupportedImports(pluginSource)
    assert.deepEqual(bad, [], `${rev.name} reported unsupported imports: ${bad.join(', ')}`)

    const rewritten = rewriteSpecifiers(pluginSource)
    assert.ok(rewritten.includes(testMap['@hermes/plugin-sdk']), 'SDK import should rewrite to blob shim URL')
    assert.ok(rewritten.includes(testMap.react), 'react import should rewrite to blob shim URL')
    assert.ok(rewritten.includes(testMap['react/jsx-runtime']), 'react/jsx-runtime should rewrite to blob shim URL')
    // Non-import copy in settings mentioning "@hermes/plugin-sdk" or "from ..." must remain uncorrupted
    assert.doesNotMatch(rewritten, /from\s+['"]@hermes\/plugin-sdk['"]/, 'no unrewritten code import left')
    assert.doesNotMatch(rewritten, /from\s+['"]react(?:\/jsx-runtime|\/jsx-dev-runtime)?['"]/)

    // Every named import Zephyr pulls from @hermes/plugin-sdk must exist in this Hermes revision
    const sdkImportMatch = pluginSource.match(/import\s*\{([^}]+)\}\s*from\s*['"]@hermes\/plugin-sdk['"]/)
    assert.ok(sdkImportMatch, 'plugin.js should import named symbols from @hermes/plugin-sdk')
    const usedNames = sdkImportMatch[1]
      .split(',')
      .map(s => s.trim().split(/\s+as\s+/)[0].trim())
      .filter(Boolean)
    const exported = parseSdkExports(sdkPath)
    const missing = usedNames.filter(name => !exported.has(name))
    assert.deepEqual(missing, [], `${rev.name} @hermes/plugin-sdk does not export: ${missing.join(', ')}`)
  })
}
