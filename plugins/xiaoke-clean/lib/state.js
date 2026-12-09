/**
 * One small JSON file holds the user's choice. It is plugin state, not profile
 * configuration: `/xiaoke` and the settings row both write it, and the Client
 * reads the effective look back through the HTTP routes.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { DEFAULT_LOOK, DEFAULT_VEIL } from './looks.generated.js'

/** Same precedence as the rest of DSH: explicit config, then $DSH_HOME, then ~/.dsh. */
export function resolveDshHome(explicit) {
  if (typeof explicit === 'string' && explicit.trim() !== '') return path.resolve(explicit)
  const env = process.env.DSH_HOME
  if (typeof env === 'string' && env.trim() !== '') return path.resolve(env)

  return path.join(os.homedir(), '.dsh')
}

const clampVeil = value => Math.min(1, Math.max(0, value))

function normalize(raw) {
  const source = raw !== null && typeof raw === 'object' ? raw : {}
  const look = typeof source.look === 'string' && source.look.trim() !== '' ? source.look.trim() : DEFAULT_LOOK
  const veil = typeof source.veil === 'number' && Number.isFinite(source.veil)
    ? clampVeil(source.veil)
    : DEFAULT_VEIL
  const tz = typeof source.tz === 'number' && Number.isFinite(source.tz) && Math.abs(source.tz) <= 14 * 60
    ? Math.round(source.tz)
    : null

  return { look, veil, tz }
}

/**
 * Create the state store.
 * @param {string} file - absolute path of the JSON state file.
 */
export function createStateStore(file) {
  let cache

  const get = () => {
    if (cache !== undefined) return cache
    try {
      cache = normalize(JSON.parse(fs.readFileSync(file, 'utf8')))
    } catch {
      cache = normalize({})
    }

    return cache
  }

  const set = (patch) => {
    const next = normalize({ ...get(), ...patch })
    cache = next
    fs.mkdirSync(path.dirname(file), { recursive: true })
    const temporary = `${file}.${process.pid}.tmp`
    fs.writeFileSync(temporary, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
    fs.renameSync(temporary, file)

    return next
  }

  return { file, get, set }
}
