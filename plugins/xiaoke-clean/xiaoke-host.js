/**
 * Host half of the xiaoke-look bundle.
 *
 * Owns the one durable choice (which look is active), answers `/xiaoke`, and
 * serves the Client the look catalog plus the current scene SVG. The Client
 * renders; it never decides time-of-day looks itself, so `auto` has one
 * implementation and the command and the settings row cannot disagree.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { AUTO, DEFAULT_LOOK, DEFAULT_VEIL, LOOKS, OFF, ORDER } from './lib/looks.generated.js'
import { createStateStore, resolveDshHome } from './lib/state.js'
import { SLOT_NAMES, autoLookId, formatOffset, localMoment, parseOffset, slotOf } from './lib/schedule.js'

export const name = 'xiaoke-look'

const VERSION = '0.1.0'
const API = '/xiaoke-look/api'
const WRITE_HEADER = 'x-xiaoke-look'
const LOOK_IDS = new Set(ORDER)

const sceneDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'scenes')
const sceneCache = new Map()

/* ------------------------------------------------------------------ helpers */

function isLookId(value) {
  return typeof value === 'string' && LOOK_IDS.has(value)
}

function normalizeLook(value) {
  if (value === AUTO || value === OFF) return value

  return isLookId(value) ? value : undefined
}

/** The look the Client should show right now, or null for `off`. */
export function effectiveLook(state, now = Date.now()) {
  if (state.look === OFF) return null
  if (state.look === AUTO) {
    const offset = typeof state.tz === 'number' ? state.tz : -new Date(now).getTimezoneOffset()

    return autoLookId(localMoment(now, offset), isLookId)
  }

  return isLookId(state.look) ? state.look : DEFAULT_LOOK
}

function lookTitle(id) {
  return LOOKS[id] === undefined || id === null ? '—' : LOOKS[id].title
}

function clockLine(state, now) {
  const offset = typeof state.tz === 'number' ? state.tz : -new Date(now).getTimezoneOffset()
  const moment = localMoment(now, offset)
  const hhmm = `${String(moment.hour).padStart(2, '0')}:${String(moment.minute).padStart(2, '0')}`
  const manual = typeof state.tz === 'number' ? '，手动设的' : ''

  return `现在是 ${moment.month} 月 ${moment.date} 日 ${hhmm}（${formatOffset(offset)}${manual}），算作${SLOT_NAMES[slotOf(moment.hour)]}`
}

function stateView(store, now = Date.now()) {
  const state = store.get()

  return {
    look: state.look,
    veil: state.veil,
    tz: state.tz,
    effective: effectiveLook(state, now),
  }
}

function bootstrapView(store) {
  return {
    version: VERSION,
    looks: ORDER.map(id => ({ ...LOOKS[id] })),
    state: stateView(store),
  }
}

function findLook(name) {
  const key = String(name ?? '').trim().toLowerCase()
  if (key === '') return undefined

  return ORDER.map(id => LOOKS[id]).find(look =>
    look.id === key || look.aliases.includes(key) || look.title.toLowerCase().includes(key))
}

function listText(store, withAliases) {
  const state = store.get()
  const active = effectiveLook(state)
  const rows = ORDER.map((id) => {
    const look = LOOKS[id]
    const mark = id === active ? '●' : '○'
    const line = `${mark} ${id.padEnd(10)} ${look.title}（${look.mode === 'dark' ? '深色' : '浅色'}）`

    return withAliases ? `${line}  也叫：${look.aliases.join('、')}` : line
  })

  return [
    '小克主题：',
    ...rows,
    '',
    `当前设置：${state.look === AUTO ? `自动（${lookTitle(active)}）` : state.look === OFF ? '关' : lookTitle(state.look)}`,
    `消息栏遮罩 ${Math.round(state.veil * 100)}%`,
    clockLine(state, Date.now()),
    '',
    '切换：/xiaoke <名字>，例如 /xiaoke 樱花、/xiaoke night',
    '自动：/xiaoke auto 随时间换（界面每 2 秒跟一次）',
    '关闭：/xiaoke off（恢复你原来的深色/浅色设置）',
    '遮罩：/xiaoke 透明 或 /xiaoke 透明 20（0 到 100 的百分比）',
    '时区：/xiaoke 时区 +8，/xiaoke 时区 自动 跟随系统',
    '/xiaoke list 连别名一起列',
  ].join('\n')
}

function parsePercent(text) {
  const value = Number(String(text).replace(/%$/, ''))

  return Number.isFinite(value) && value >= 0 && value <= 100 ? Math.round(value) / 100 : undefined
}

/** Apply one `/xiaoke` argument line; returns the reply text. */
export function runCommand(store, rawInput) {
  const raw = String(rawInput ?? '').trim().replace(/^\/xiaoke\b/i, '').trim()
  const [word = '', ...rest] = raw.split(/\s+/)
  const amount = rest[0]
  const key = word.toLowerCase()

  if (word === '' || key === 'list' || key === '列表') {
    return listText(store, word !== '')
  }
  if (key === 'auto' || key === '自动' || key === '随时间') {
    const state = store.set({ look: AUTO })
    const id = effectiveLook(state)

    return `已记住自动模式，现在显示「${lookTitle(id)}」。\n${clockLine(state, Date.now())}\n清晨 5–9 睡衣早餐；白天 9–16 窗边读书 / 咖啡店 / 雨天轮换，隔天换成当季；黄昏 16–19 放学；夜晚 19–23 台灯夜读（夏天隔天烟花祭，12 月 20 日到 1 月 6 日圣诞）；深夜 23–5 敲代码和侦探隔天轮换。`
  }
  if (key === 'off' || key === '关' || key === '关闭') {
    store.set({ look: OFF })

    return '小克主题已关闭，界面恢复你原来的深色/浅色设置。想再打开：/xiaoke auto 或 /xiaoke <名字>。'
  }
  if (key === '透明' || key === '遮罩' || key === 'veil') {
    const current = store.get().veil
    let veil = current > 0 ? 0 : DEFAULT_VEIL

    if (amount !== undefined) {
      const parsed = parsePercent(amount)
      if (parsed === undefined) return `「${amount}」不是 0 到 100 之间的百分比。`
      veil = parsed
    }
    store.set({ veil })

    return veil === 0
      ? '消息栏后面的插画现在全透明（没有遮罩）。字看不清的话：/xiaoke 透明 20'
      : `消息栏遮罩 ${Math.round(veil * 100)}%（默认 ${Math.round(DEFAULT_VEIL * 100)}%）。`
  }
  if (key === '时区' || key === 'tz') {
    if (amount === undefined) return `${clockLine(store.get(), Date.now())}。\n用 /xiaoke 时区 +8 固定时区，/xiaoke 时区 自动 跟随系统。`
    if (amount === '自动' || amount.toLowerCase() === 'auto') {
      store.set({ tz: null })
    } else {
      const offset = parseOffset(amount)
      if (offset === undefined) return `「${amount}」不是时区，写成 +8、-5 或 +5:30 这样。`
      store.set({ tz: offset })
    }

    return `${clockLine(store.get(), Date.now())}。`
  }
  const look = findLook(word)

  if (look === undefined) {
    return `没有叫「${word}」的主题。\n\n${listText(store, false)}`
  }
  store.set({ look: look.id })

  return `已换成「${look.title}」，之后新开的会话也用它。想让它随时间变：/xiaoke auto`
}

/* --------------------------------------------------------------- HTTP pieces */

function sendJson(response, status, payload) {
  const body = JSON.stringify(payload)
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  })
  response.end(body)
}

function sendSvg(response, svg) {
  response.writeHead(200, {
    'content-type': 'image/svg+xml; charset=utf-8',
    'cache-control': 'public, max-age=86400',
    'content-length': Buffer.byteLength(svg),
  })
  response.end(svg)
}

function readBody(request, limit = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    request.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) {
        request.destroy()
        reject(new Error('body too large'))
        return
      }
      chunks.push(chunk)
    })
    request.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8')
      if (text.trim() === '') return resolve({})
      try { resolve(JSON.parse(text)) } catch { reject(new Error('body is not JSON')) }
    })
    request.on('error', reject)
  })
}

/** Same-origin, JSON-only writes: the custom header cannot ride a cross-site request. */
function guardWrite(request) {
  if (request.headers[WRITE_HEADER] !== '1') return false
  const site = request.headers['sec-fetch-site']
  if (typeof site === 'string' && site === 'cross-site') return false
  const contentType = String(request.headers['content-type'] ?? '')

  return contentType.toLowerCase().startsWith('application/json')
}

function sceneFor(id) {
  if (!isLookId(id)) return undefined
  const cached = sceneCache.get(id)
  if (cached !== undefined) return cached
  const svg = readFileSync(path.join(sceneDir, `${id}.svg`), 'utf8')
  sceneCache.set(id, svg)

  return svg
}

/* ------------------------------------------------------------- plugin entry */

export function apply(ctx) {
  const store = createStateStore(path.join(resolveDshHome(), 'xiaoke-look', 'state.json'))

  ctx.effect(() => {
    console.log(`[xiaoke-look] mounted; state ${store.file}`)
    return () => { console.log('[xiaoke-look] unmounted') }
  }, 'xiaoke-look: lifecycle log')

  ctx.inject(['commands'], (scope) => {
    scope.effect(() => scope.commands.register({
      name: 'xiaoke',
      description: '切换小克主题：/xiaoke 樱花 固定一套，/xiaoke auto 随时间自动换，/xiaoke list 列出全部，/xiaoke off 关闭，/xiaoke 透明 20 调遮罩',
      input: { hint: '[名字 | auto | off | list | 透明 <0-100> | 时区 <±h>]' },
      handler: (invocation) => ({ kind: 'success', text: runCommand(store, invocation.rawInput) }),
    }), 'xiaoke-look: /xiaoke command')
  })

  ctx.inject(['webServer'], (scope) => {
    const route = (method, suffix, handler, guarded = false) => ({
      kind: 'exact',
      path: API + suffix,
      handler: async (request, response) => {
        if (request.method !== method) {
          response.writeHead(405, { allow: method })
          response.end()

          return
        }
        if (guarded && !guardWrite(request)) {
          sendJson(response, 403, { ok: false, message: 'missing write marker or wrong content type' })

          return
        }
        try {
          const body = method === 'GET' ? {} : await readBody(request)
          await handler(body, request, response)
        } catch (error) {
          if (!response.headersSent) sendJson(response, 400, { ok: false, message: String(error?.message ?? error) })
          else response.end()
        }
      },
    })

    const routes = [
      route('GET', '/bootstrap', (_body, _request, response) => {
        sendJson(response, 200, { ok: true, ...bootstrapView(store) })
      }),
      route('GET', '/state', (_body, _request, response) => {
        sendJson(response, 200, { ok: true, version: VERSION, ...stateView(store) })
      }),
      route('POST', '/look', (body, _request, response) => {
        const look = normalizeLook(body.look)
        if (look === undefined) {
          sendJson(response, 400, { ok: false, message: 'unknown look' })

          return
        }
        store.set({ look })
        sendJson(response, 200, { ok: true, version: VERSION, ...stateView(store) })
      }, true),
      route('POST', '/veil', (body, _request, response) => {
        const veil = Number(body.veil)
        if (!Number.isFinite(veil) || veil < 0 || veil > 1) {
          sendJson(response, 400, { ok: false, message: 'veil must be 0..1' })

          return
        }
        store.set({ veil })
        sendJson(response, 200, { ok: true, version: VERSION, ...stateView(store) })
      }, true),
      route('POST', '/tz', (body, _request, response) => {
        const tz = body.tz === null ? null : Number(body.tz)
        if (tz !== null && (!Number.isFinite(tz) || Math.abs(tz) > 14 * 60)) {
          sendJson(response, 400, { ok: false, message: 'tz must be minutes or null' })

          return
        }
        store.set({ tz })
        sendJson(response, 200, { ok: true, version: VERSION, ...stateView(store) })
      }, true),
    ]

    for (const id of ORDER) {
      routes.push(route('GET', `/scene/${id}.svg`, (_body, _request, response) => {
        sendSvg(response, sceneFor(id))
      }))
    }

    scope.effect(() => {
      const offs = routes.map(entry => scope.webServer.register(entry))
      return () => {
        for (const off of offs) { try { off() } catch { /* already gone */ } }
      }
    }, 'xiaoke-look: http routes')
  })
}
