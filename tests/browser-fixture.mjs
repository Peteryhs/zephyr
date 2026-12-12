import { createRequire } from 'node:module'
import { accessSync, constants } from 'node:fs'
import { delimiter, join } from 'node:path'

const require = createRequire(import.meta.url)

// Browser-backed tests remain optional where Playwright or pngjs is absent.
// Prefer the project's own dependencies; a separate tools installation can be
// supplied through ZEPHYR_PLAYWRIGHT_ROOT.
export function loadBrowserTools() {
  const resolve = name => {
    try { return require(name) } catch (error) {
      if (error.code !== 'MODULE_NOT_FOUND') throw error
      const root = process.env.ZEPHYR_PLAYWRIGHT_ROOT
      if (!root) return null
      try { return require(require.resolve(name, { paths: [root] })) } catch (fallbackError) {
        if (fallbackError.code !== 'MODULE_NOT_FOUND') throw fallbackError
        return null
      }
    }
  }
  const playwright = resolve('playwright')
  const pngjs = resolve('pngjs')
  if (!playwright) return null
  const executable = file => {
    try { accessSync(file, constants.X_OK); return true } catch { return false }
  }
  const managed = playwright.chromium.executablePath()
  const system = () => (process.env.PATH || '').split(delimiter).flatMap(dir =>
    ['chromium', 'chromium-browser', 'google-chrome', 'google-chrome-stable'].map(name => join(dir, name))
  ).find(executable)
  const executablePath = process.env.ZEPHYR_CHROMIUM || (executable(managed) ? managed : system())
  if (!executablePath) return null
  return {
    chromium: playwright.chromium,
    PNG: pngjs?.PNG,
    launchOptions: { executablePath },
  }
}
