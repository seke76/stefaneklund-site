// Runs before every build (see package.json). Fails the build if an app folder under app/
// is missing from lib/apps.ts or never sends a statistics beacon, so every app shows up
// on the admin page. Folders that aren't apps are listed in NOT_APPS.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const NOT_APPS = new Set(['admin', 'api'])
const root = new URL('..', import.meta.url).pathname
const registry = readFileSync(join(root, 'lib/apps.ts'), 'utf8')
const ids = new Set([...registry.matchAll(/^\s{4}id: '([^']+)'/gm)].map((m) => m[1]))

function sources(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    if (statSync(p).isDirectory()) return sources(p)
    return /\.(tsx?|jsx?)$/.test(f) ? [readFileSync(p, 'utf8')] : []
  })
}

const problems = []
for (const name of readdirSync(join(root, 'app'))) {
  const dir = join(root, 'app', name)
  if (!statSync(dir).isDirectory() || NOT_APPS.has(name) || name.startsWith('(') || name.startsWith('_')) continue
  if (!ids.has(name)) {
    problems.push(`app/${name} is not listed in lib/apps.ts`)
    continue
  }
  if (!sources(dir).some((src) => /<PageView\b|beacon\(|sendBeacon\(/.test(src))) {
    problems.push(`app/${name} never sends a beacon (add <PageView page="…" /> with a beacon from lib/apps.ts)`)
  }
}

if (problems.length) {
  console.error('\nEvery app must be registered for the admin page (see AGENTS.md):\n- ' + problems.join('\n- ') + '\n')
  process.exit(1)
}
console.log(`check-apps: ${ids.size} apps registered for the admin page`)
