// Smoke test for client.js: drives apply() against stub services and asserts
// the theme registration / look application / manual-switch-off behaviour.
import { LOOKS } from '../lib/looks.generated.js'

let captured
const cleanups = []
const listeners = []
const registeredSlots = []
const registeredThemes = []
const fetches = []
let preference = 'light'

globalThis.window = {
  __ModuleLoader__: { load(definition) { captured = definition } },
  setInterval, clearInterval, setTimeout, clearTimeout,
  addEventListener() {}, removeEventListener() {},
  requestAnimationFrame(callback) { return setTimeout(callback, 0) },
  cancelAnimationFrame(id) { clearTimeout(id) },
}
globalThis.document = { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} }
globalThis.ResizeObserver = class { observe() {} disconnect() {} }
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '760px' })

const ReactStub = {
  Fragment: 'fragment',
  createElement: (type, props, ...children) => ({ type, props, children }),
  useRef: () => ({ current: null }),
  useState: value => [value, () => {}],
  useEffect: () => {},
}

const snapshot = () => ({
  preference,
  active: { id: preference, colorScheme: 'light', tokens: {} },
  themes: [],
  revision: 1,
})

const theme = {
  getTheme: snapshot,
  register(definition) { registeredThemes.push(definition); return () => {} },
  setTheme(id) { preference = id; for (const listener of listeners) listener(snapshot()) },
}

const ctx = {
  effect(fn) { const cleanup = fn(); if (typeof cleanup === 'function') cleanups.push(cleanup) },
  on(event, listener) { if (event === 'theme/change') listeners.push(listener) },
  get() { return undefined },
  theme,
  locale: { register() { return () => {} }, bind() { return key => key } },
  slots: {
    inject(_key, callback) { callback(); return () => {} },
    register(options) { registeredSlots.push([options.name, options.id]); return () => {} },
  },
}

const looks = Object.values(LOOKS)
const json = payload => ({ ok: true, status: 200, json: async () => payload })

globalThis.fetch = async (url, init = {}) => {
  fetches.push([url, init.method ?? 'GET', init.body ?? null])
  if (url.includes('/bootstrap')) {
    return json({ ok: true, version: '0.1.0', looks, state: { look: 'afternoon', veil: 0.42, effective: 'afternoon' } })
  }
  if (url.includes('/state')) {
    return json({ ok: true, version: '0.1.0', look: 'afternoon', veil: 0.42, effective: 'afternoon' })
  }
  if (url.includes('/look')) {
    const body = JSON.parse(init.body)
    return json({ ok: true, version: '0.1.0', look: body.look, veil: 0.42, effective: body.look === 'off' ? null : 'night' })
  }
  if (url.includes('/veil')) return json({ ok: true, version: '0.1.0', look: 'afternoon', veil: 0.2, effective: 'afternoon' })
  throw new Error(`unexpected fetch ${url}`)
}

await import('../client.js')
if (captured === undefined) throw new Error('client bundle did not register')

const moduleApi = captured.factory(id => (id === 'react' ? ReactStub : {}))
console.log('module inject:', moduleApi.inject)
moduleApi.apply(ctx)
await new Promise(resolve => setTimeout(resolve, 50))

console.log('slots:', registeredSlots)
console.log('themes:', registeredThemes.length, registeredThemes.map(t => `${t.id}/${t.colorScheme}/${Object.keys(t.tokens).length}`).slice(0, 3))
console.log('preference after boot:', preference)
console.log('fetches:', fetches.map(f => f[0].replace('/xiaoke-look/api', '') + ':' + f[1]))

if (registeredThemes.length !== 13) throw new Error(`expected 13 themes, got ${registeredThemes.length}`)
if (preference !== 'xiaoke:afternoon') throw new Error(`expected theme xiaoke:afternoon, got ${preference}`)

// Manual Appearance switch must turn the look off and persist it.
fetches.length = 0
theme.setTheme('dark')
await new Promise(resolve => setTimeout(resolve, 20))
console.log('after manual switch -> preference:', preference, 'fetches:', fetches.map(f => f[0].replace('/xiaoke-look/api', '') + ':' + f[1]))
const posted = fetches.find(f => f[0].endsWith('/look'))
if (posted === undefined) throw new Error('manual switch did not persist look=off')
if (JSON.parse(posted[2]).look !== 'off') throw new Error('manual switch persisted the wrong look')

for (const cleanup of cleanups) cleanup()
console.log('OK')


