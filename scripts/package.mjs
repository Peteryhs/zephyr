// Package only committed runtime files. Git supplies the same ZIP layout on Windows and Unix.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()
const commit = git('rev-parse', 'HEAD')
const files = ['plugin.js', 'assets/backwater.jpg', 'LICENSE']
const changed = git('diff', '--name-only', commit, '--', 'package.json', ...files)
if (changed) throw new Error(`Commit release inputs before packaging:\n${changed}`)

const { version } = JSON.parse(git('show', `${commit}:package.json`))
const filename = `zephyr-v${version}.zip`
const dist = new URL('../dist/', import.meta.url)
await mkdir(dist, { recursive: true })
git('archive', '--format=zip', '--prefix=zephyr/', '-o', `dist/${filename}`, commit, '--', ...files)
const digest = createHash('sha256').update(await readFile(new URL(filename, dist))).digest('hex')
await writeFile(new URL(filename + '.sha256', dist), `${digest}  ${filename}\n`)
console.log(`Packaged ${commit.slice(0, 7)} as dist/${filename} and wrote its SHA-256 checksum.`)
