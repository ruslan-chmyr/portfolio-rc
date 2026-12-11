#!/usr/bin/env node
/**
 * Type-check the app once per content profile.
 *
 * `tsconfig.app.json` maps `@profile/*` to the default (frontend) profile, so
 * a plain `tsc -b` never sees another profile's JSON. For every directory in
 * `src/content/profiles/` that has a `profile.json`, this writes a throwaway
 * tsconfig to `node_modules/.tmp/` that extends `tsconfig.app.json` and only
 * re-points `@profile/*`, then runs `tsc` on it. The content contracts in
 * `src/content/types.ts` are reused as-is.
 *
 * Usage: npm run typecheck:profiles
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const profilesDir = join(root, 'src/content/profiles')
const tmpDir = join(root, 'node_modules/.tmp')
const tsc = join(root, 'node_modules/.bin/tsc')

const profiles = readdirSync(profilesDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && existsSync(join(profilesDir, entry.name, 'profile.json')))
  .map((entry) => entry.name)
  .sort()

mkdirSync(tmpDir, { recursive: true })
const rel = (path) => relative(tmpDir, path).split('\\').join('/')

let failed = 0
for (const id of profiles) {
  const config = join(tmpDir, `tsconfig.profile-${id}.json`)
  writeFileSync(
    config,
    `${JSON.stringify(
      {
        extends: rel(join(root, 'tsconfig.app.json')),
        compilerOptions: {
          tsBuildInfoFile: `./tsconfig.profile-${id}.tsbuildinfo`,
          paths: { '@profile/*': [`${rel(join(profilesDir, id))}/*`] },
        },
        include: [rel(join(root, 'src'))],
        exclude: [rel(join(root, 'src/**/*.test.ts'))],
      },
      null,
      2,
    )}\n`,
  )
  const result = spawnSync(tsc, ['-p', config, '--pretty'], { cwd: root, stdio: 'inherit' })
  const ok = result.status === 0
  if (!ok) failed += 1
  console.log(`${ok ? '✓' : '✗'} @profile → src/content/profiles/${id}`)
}

process.exit(failed === 0 ? 0 : 1)
