/**
 * Client half of the xiaoke-look bundle.
 *
 * Three jobs:
 *  1. register the 13 looks as Client themes (palette + forced light/dark),
 *  2. wrap the conversation scroll body in a paper layer that paints the
 *     look's illustration behind the transcript,
 *  3. add one row to Settings -> General and keep it in sync with the Host.
 *
 * The Host owns the choice and the `auto` schedule; this half only applies what
 * `/xiaoke-look/api/state` reports. It is a module-loader bundle: React comes
 * from the browser module table, and no @deepseek-ai package is imported.
 */
window.__ModuleLoader__.load({
  id: '@local/xiaoke-clean',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'xiaoke-look'
    const API = '/xiaoke-look/api'
    const THEME_PREFIX = 'xiaoke:'
    const POLL_MS = 2000
    const VEIL_DELAY_MS = 250

    /* ------------------------------------------------------------- dictionaries */

    const zh = {
      title: '小克主题',
      description: '13 套小克（Claude 娘）主题：一张插画、一套配色，插画淡出成纸面。可以固定一套，也可以随时间自动换。',
      look: '主题',
      off: '关（用我自己的深色/浅色）',
      auto: '自动（跟时间和季节）',
      veil: '插画遮罩',
      hint: '也可以用 /xiaoke 樱花 直接切换；自动模式每 2 秒跟一次时间。',
      unavailable: '宿主部分没有响应：设置仍是你的，但插画和配色暂时不会出现。',
      loading: '正在读取主题…',
      failed: '读取失败',
    }

    const en = {
      title: 'Xiaoke looks',
      description: 'Thirteen Claude-chan looks for the conversation area: an illustration, its own palette, fading into paper. Pick one, or follow the time of day.',
      look: 'Look',
      off: 'Off (keep my light/dark)',
      auto: 'Auto (time and season)',
      veil: 'Picture veil',
      hint: 'You can also type /xiaoke sakura. Auto checks the clock every 2 seconds.',
      unavailable: 'The Host half is not answering: your preference is kept, but the illustration and palette stay hidden.',
      loading: 'Loading looks…',
      failed: 'Could not load',
    }

    /* ------------------------------------------------------------------ helpers */

    const themeIdOf = id => THEME_PREFIX + id
    const isOurTheme = id => typeof id === 'string' && id.startsWith(THEME_PREFIX)

    function rgba(hex, alpha) {
      const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex))
      if (match === null) return `rgba(0, 0, 0, ${alpha})`

      return `rgba(${parseInt(match[1], 16)}, ${parseInt(match[2], 16)}, ${parseInt(match[3], 16)}, ${alpha})`
    }

    function createStore(initial) {
      let snapshot = initial
      const listeners = new Set()

      return {
        get: () => snapshot,
        set(next) {
          snapshot = next
          for (const listener of listeners) {
            try { listener() } catch { /* one bad subscriber must not stop the rest */ }
          }
        },
        subscribe(listener) {
          listeners.add(listener)

          return () => { listeners.delete(listener) }
        },
      }
    }

    const store = createStore({
      ready: false,
      failed: false,
      version: '',
      looks: [],
      byId: Object.create(null),
      look: 'afternoon',
      veil: 0.42,
      effective: null,
    })

    function useSnapshot() {
      const [snapshot, setSnapshot] = React.useState(store.get())
      React.useEffect(() => store.subscribe(() => setSnapshot(store.get())), [])

      return snapshot
    }

    async function request(path, body) {
      const init = body === undefined
        ? { method: 'GET' }
        : {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-xiaoke-look': '1' },
            body: JSON.stringify(body),
          }
      const response = await fetch(API + path, { credentials: 'same-origin', cache: 'no-store', ...init })
      const data = await response.json().catch(() => null)
      if (!response.ok || (data !== null && data.ok === false)) {
        throw new Error(data !== null && typeof data.message === 'string' ? data.message : `HTTP ${response.status}`)
      }

      return data
    }

    /* -------------------------------------------------------------- scene layer */

    const LAYER_CSS = `
.xkl-layer{display:contents}
.xkl-layer.xkl-on{position:relative;display:flex;flex-direction:column;flex:1 1 0;min-height:0;isolation:isolate}
.xkl-img{position:absolute;z-index:-1;display:block;pointer-events:none;user-select:none;-webkit-user-drag:none}
.xkl-veil{position:absolute;inset:0;z-index:-1;pointer-events:none}
.xkl-textback{position:absolute;top:0;bottom:0;z-index:-1;pointer-events:none}
`

    /**
     * Place the picture and its face. DSH keeps the transcript on a centred
     * reading axis (`--dsh-chat-content-width`); the face goes into the margin
     * between that axis and the column edge.
     *
     * The image is laid over the whole column rather than only the picture
     * box: the scene SVG paints its paper and drifting particles past the
     * illustration's own viewBox, so a full-column viewport lets the petals
     * reach the blank paper the way the original window-sized backdrop did.
     *
     * Right-side scenes pin their viewBox with `preserveAspectRatio="xMaxYMin"`
     * (the picture hugs the scene's right edge), left-side scenes use
     * `xMinYMin`. So the face offset is measured from the matching edge of the
     * image; the whole picture is shifted until that face sits at `target`.
     */
    function geometryOf(look, box) {
      const pictureWidth = Math.min(box.width, box.height / look.aspect)
      const content = Math.min(box.content, box.width)
      const gutter = Math.max(0, (box.width - content) / 2)
      const target = gutter >= 180 ? gutter / 2 : Math.min(120, Math.max(36, box.width * 0.14))
      const anchoredRight = look.side === 'right'
      const shift = anchoredRight
        ? (1 - look.face.x) * pictureWidth - target
        : target - look.face.x * pictureWidth
      // Grow the image box away from its anchored edge so its paper and
      // particles cover the whole column without moving the picture.
      const left = anchoredRight ? 0 : Math.round(shift)
      const width = anchoredRight ? Math.round(box.width + shift) : Math.round(box.width - shift)
      // The reading column gets its own soft paper wash, so drifting petals
      // read as paper texture rather than noise behind the text.
      const backLeft = Math.max(0, Math.round(gutter) - 48)
      const backWidth = Math.min(box.width, Math.round(content) + 96)

      return {
        img: {
          top: 0,
          left,
          width: Math.max(1, width),
          height: Math.round(box.height),
        },
        back: { left: backLeft, width: Math.max(1, backWidth) },
      }
    }

    function SceneLayer({ children }) {
      const snapshot = useSnapshot()
      const look = snapshot.effective !== null ? snapshot.byId[snapshot.effective] : null
      const layerRef = React.useRef(null)
      const [box, setBox] = React.useState(null)

      React.useEffect(() => {
        if (look === null) {
          setBox(null)

          return undefined
        }
        const element = layerRef.current
        if (element === null) return undefined
        let frame = 0
        const measure = () => {
          const rect = element.getBoundingClientRect()
          if (rect.width < 2 || rect.height < 2) return
          const styles = getComputedStyle(element)
          const chatWidth = parseFloat(styles.getPropertyValue('--dsh-chat-content-width'))
          let content = Number.isFinite(chatWidth) && chatWidth > 200 ? chatWidth : NaN
          if (!Number.isFinite(content)) {
            const column = parseFloat(styles.getPropertyValue('--dsh-conversation-column-width'))
            content = Number.isFinite(column) && column > 0 ? Math.min(920, Math.max(680, column * 0.64)) : 760
          }
          setBox({ width: rect.width, height: rect.height, content })
        }
        const schedule = () => {
          window.cancelAnimationFrame(frame)
          frame = window.requestAnimationFrame(measure)
        }
        measure()
        const observer = new ResizeObserver(schedule)
        observer.observe(element)

        return () => {
          window.cancelAnimationFrame(frame)
          observer.disconnect()
        }
      }, [look === null ? null : look.id])

      if (look === null) {
        return h('div', { ref: layerRef, className: 'xkl-layer' },
          h('style', null, LAYER_CSS),
          children)
      }

      const geometry = box === null ? null : geometryOf(look, box)
      const imageUrl = `${API}/scene/${look.id}.svg${snapshot.version === '' ? '' : `?v=${encodeURIComponent(snapshot.version)}`}`
      // Shade follows the veil: a fully transparent veil means "no paper over
      // the picture at all", so it removes the text wash too.
      const shade = snapshot.veil === 0 ? 0 : Math.min(0.7, 0.55 * (snapshot.veil / 0.42))
      const backStyle = geometry === null || shade < 0.01
        ? null
        : {
            left: geometry.back.left,
            width: geometry.back.width,
            background: `linear-gradient(to bottom, ${rgba(look.paper, 0)} 0px, ${rgba(look.paper, shade)} 28px, ${rgba(look.paper, shade)} calc(100% - 40px), ${rgba(look.paper, 0)} 100%)`,
            maskImage: 'linear-gradient(to right, transparent 0px, #000 52px, #000 calc(100% - 52px), transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to right, transparent 0px, #000 52px, #000 calc(100% - 52px), transparent 100%)',
          }

      return h('div', { ref: layerRef, className: 'xkl-layer xkl-on', style: { background: look.paper } },
        h('style', null, LAYER_CSS),
        geometry !== null && h('img', {
          className: 'xkl-img',
          style: geometry.img,
          src: imageUrl,
          alt: '',
          draggable: false,
          'aria-hidden': true,
        }),
        h('div', { className: 'xkl-veil', style: { background: rgba(look.paper, snapshot.veil) } }),
        backStyle !== null && h('div', { className: 'xkl-textback', style: backStyle }),
        children)
    }

    /* ----------------------------------------------------------- settings row */

    const ROW_CSS = `
.xkl-row{display:flex;flex-direction:column;gap:10px;padding:16px 0;border-bottom:0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,.08))}
.xkl-row-head{display:flex;flex-direction:column;gap:4px}
.xkl-row-title{font-size:14px;font-weight:400;line-height:22px;color:var(--dsw-alias-label-primary, #111)}
.xkl-row-desc{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary, #666)}
.xkl-row-controls{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.xkl-field{display:inline-flex;align-items:center;gap:8px;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary, #444)}
.xkl-select{height:36px;padding:0 30px 0 12px;border:0.5px solid var(--dsw-alias-border-l2, #ddd);border-radius:var(--dsw-radius-md, 8px);background:var(--dsw-alias-bg-module-platform, transparent);font:inherit;font-size:13px;color:var(--dsw-alias-label-primary, #111);cursor:pointer}
.xkl-select:disabled{opacity:.6;cursor:default}
.xkl-range{width:140px;accent-color:var(--dsw-alias-brand-primary, #c8561f);cursor:pointer}
.xkl-value{min-width:38px;text-align:right;font-size:12px;color:var(--dsw-alias-label-tertiary, #666);font-variant-numeric:tabular-nums}
.xkl-row-hint{font-size:12px;line-height:18px;color:var(--dsw-alias-label-caption, #888)}
.xkl-row-hint.is-error{color:var(--dsw-alias-state-error-primary, #b3392f)}
.xkl-row-hint code{font-family:var(--ds-font-family-code, monospace);font-size:12px}
`

    function LookRow(props) {
      const snapshot = useSnapshot()
      const t = typeof props.t === 'function' ? props.t : key => key
      const [error, setError] = React.useState(null)
      const [busy, setBusy] = React.useState(false)

      const pick = async (value) => {
        if (busy === true) return
        setBusy(true)
        setError(null)
        try {
          await actions.setLook(value)
        } catch (failure) {
          setError(String(failure !== null && failure !== undefined && failure.message ? failure.message : failure))
        } finally {
          setBusy(false)
        }
      }

      return h('div', { className: 'xkl-row' },
        h('style', null, ROW_CSS),
        h('div', { className: 'xkl-row-head' },
          h('div', { className: 'xkl-row-title' }, t('title')),
          h('div', { className: 'xkl-row-desc' }, t('description'))),
        h('div', { className: 'xkl-row-controls' },
          h('label', { className: 'xkl-field' },
            h('span', null, t('look')),
            h('select', {
              className: 'xkl-select',
              value: snapshot.look,
              disabled: snapshot.ready !== true || snapshot.failed === true || busy,
              onChange: (event) => { void pick(event.target.value) },
            },
            h('option', { value: 'off' }, t('off')),
            h('option', { value: 'auto' }, t('auto')),
            snapshot.looks.map(look => h('option', { key: look.id, value: look.id }, look.title)))),
          snapshot.effective !== null && h('label', { className: 'xkl-field' },
            h('span', null, t('veil')),
            h('input', {
              className: 'xkl-range',
              type: 'range',
              min: 0,
              max: 100,
              step: 5,
              value: Math.round(snapshot.veil * 100),
              onChange: (event) => { actions.setVeil(Number(event.target.value) / 100) },
            }),
            h('span', { className: 'xkl-value' }, `${Math.round(snapshot.veil * 100)}%`))),
        h('div', {
          className: snapshot.failed === true || error !== null ? 'xkl-row-hint is-error' : 'xkl-row-hint',
        }, error !== null
          ? error
          : snapshot.failed === true
            ? t('unavailable')
            : snapshot.ready !== true
              ? t('loading')
              : t('hint')))
    }

    /** Writes installed by apply; the row is registered once and calls through this. */
    const actions = {
      setLook: async () => {},
      setVeil: () => {},
    }

    /* ------------------------------------------------------------ chrome */

    const CHROME_CSS = `
/* 圆角归零 */
:root,
body {
  --dsw-radius-xs: 0px !important;
  --dsw-radius-sm: 0px !important;
  --dsw-radius-md: 0px !important;
  --dsw-radius-lg: 0px !important;
  --dsw-radius-xl: 0px !important;
  --dsw-radius-panel: 0px !important;
}
[class*="_pill_"],
[class*="_tag_"],
[class*="_tab_"],
[class*="_tabs_"],
[class*="_button_"],
[class*="_bubble_"] {
  border-radius: 0 !important;
}

/* 桌面版才动侧栏 */
html[data-xc-desktop] [class*="_brand"],
html[data-xc-desktop] [class*="_buildVersion"] {
  display: none !important;
}
html[data-xc-desktop] [class*="_root"]:not([class*="_collapsed"]) > [class*="_logoRow"] {
  height: 0 !important;
  min-height: 0 !important;
  padding: 0 !important;
  margin: 0 !important;
  overflow: hidden !important;
}
html[data-xc-desktop] #xc-toggle {
  position: fixed;
  z-index: 30;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  margin: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  color: var(--dsw-alias-label-tertiary, #888);
  cursor: pointer;
  -webkit-app-region: no-drag;
}
html[data-xc-desktop] #xc-toggle:hover {
  color: var(--dsw-alias-label-primary, #222);
  background: color-mix(in srgb, currentColor 10%, transparent);
}
html[data-xc-desktop] #xc-toggle svg {
  width: 18px;
  height: 18px;
  display: block;
}

/* dock 列头竖线 */
[data-dockkit-host="dock"][data-dockkit-column="0"] > [class*="_tabHost_"] {
  border-left: 0 !important;
}

/* 工作区字号 */
[data-sidebar-scrollport] [class*="_title"],
[class*="_projectRow"] [class*="_title"],
[class*="_sessionRow"] [class*="_title"] {
  font-size: var(--xc-ws-font, 16px) !important;
  line-height: 1.45 !important;
}
[data-sidebar-scrollport] [class*="_meta"] {
  font-size: 13px !important;
  line-height: 20px !important;
}
[class*="_projectRow"],
[class*="_sessionRow"] {
  min-height: 36px !important;
  height: auto !important;
}

/* 整窗壁纸：模糊铺满 + 清晰叠层 */
[data-xc-wall-layer] {
  position: fixed;
  inset: 0;
  pointer-events: none;
  background-repeat: no-repeat;
  background-image: var(--xc-wall-img);
}
#xc-wall-blur {
  z-index: 0;
  background-size: cover;
  background-position: right center;
  filter: blur(26px) saturate(0.95) brightness(1.04);
  transform: scale(1.12);
}
#xc-wall-art {
  z-index: 1;
  background-size: auto 92%;
  background-position: right bottom;
}
html,
body {
  background-color: var(--dsw-alias-bg-base, #f6f1e7) !important;
}
html[data-xc-wall] .xkl-img,
html[data-xc-wall] .xkl-back {
  display: none !important;
}

/* 标题栏磨砂 */
[data-xc-frost] {
  -webkit-backdrop-filter: blur(10px) saturate(1.1) !important;
  backdrop-filter: blur(10px) saturate(1.1) !important;
  background: color-mix(in srgb, var(--dsw-alias-bg-base, #f6f1e7) 45%, transparent) !important;
}

/* 输入框主题色 */
[data-xc-composer] {
  background: color-mix(in srgb, var(--dsw-alias-bg-base, #f6f1e7) 90%, transparent) !important;
  -webkit-backdrop-filter: blur(6px) !important;
  backdrop-filter: blur(6px) !important;
}

/* 内容浮在壁纸之上 */
body > *:not([data-xc-wall-layer]) {
  position: relative;
  z-index: 2;
  background: transparent !important;
}
[class*="_root"] {
  background: transparent !important;
}
`

    const startChrome = (ctx) => {
      console.info('[xiaoke-clean] chrome active', /\bElectron\//.test(window.navigator.userAgent) ? '(desktop)' : '(browser)')
      const BUTTON_ID = 'xc-toggle'
      const API = '/xiaoke-look/api'
      const STORE_KEY = 'xiaoke-clean:workspace-font'
      const FONT_VAR = '--xc-ws-font'
      const BOX = 26
      const GLYPH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" /><path d="M9.5 4.5v15" /></svg>'

      const isDesktopApp = () => /\bElectron\//.test(window.navigator.userAgent)

      const readSize = () => {
        const raw = Number(window.localStorage.getItem(STORE_KEY))
        return Number.isFinite(raw) && raw >= 11 && raw <= 24 ? raw : 16
      }
      const applySize = size => document.documentElement.style.setProperty(FONT_VAR, `${size}px`)
      applySize(readSize())

      const style = document.createElement('style')
      style.id = 'xc-chrome-style'
      style.textContent = CHROME_CSS
      document.head.appendChild(style)

      if (isDesktopApp()) document.documentElement.setAttribute('data-xc-desktop', '')

      /* 设置行：工作区字号 */
      const WorkspaceFontRow = () => {
        const [size, setSize] = React.useState(readSize)
        const commit = next => {
          const value = Math.min(24, Math.max(11, Math.round(next)))
          setSize(value)
          window.localStorage.setItem(STORE_KEY, String(value))
          applySize(value)
        }

        return h('div', { style: { display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 0' } },
          h('div', { style: { flex: '1 1 auto', minWidth: 0 } },
            h('div', { style: { fontSize: '14px', lineHeight: '22px', color: 'var(--dsw-alias-label-primary)' } }, '工作区字号'),
            h('div', { style: { fontSize: '12px', lineHeight: '18px', color: 'var(--dsw-alias-label-tertiary)' } }, '左侧工作区与会话列表的文字大小'),
          ),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', flex: 'none' } },
            h('input', {
              type: 'range', min: 11, max: 24, step: 1, value: size,
              'aria-label': '工作区字号',
              onChange: event => commit(Number(event.target.value)),
              style: { width: '150px' },
            }),
            h('span', { style: { minWidth: '44px', textAlign: 'right', fontSize: '13px', fontVariantNumeric: 'tabular-nums', color: 'var(--dsw-alias-label-secondary)' } }, `${size}px`),
          ),
        )
      }

      const slotOff = ctx.slots.inject('settings.general.item', () => ctx.slots.register({
        name: 'settings.general.item',
        id: 'xiaoke-clean-workspace-font',
        order: 11.5,
      }, WorkspaceFontRow))

      /* 壁纸 */
      const layers = () => ['xc-wall-blur', 'xc-wall-art'].map(id => document.getElementById(id)).filter(Boolean)
      const ensureLayers = () => {
        for (const id of ['xc-wall-blur', 'xc-wall-art']) {
          if (document.getElementById(id) !== null) continue
          const layer = document.createElement('div')
          layer.id = id
          layer.setAttribute('data-xc-wall-layer', '')
          document.body.prepend(layer)
        }
      }
      const clearLayers = () => {
        for (const node of layers()) node.remove()
      }

      let wallLook = ''
      const syncWall = () => {
        fetch(`${API}/state`, { headers: { 'x-xiaoke-look': '1' } })
          .then(response => (response.ok ? response.json() : null))
          .then(state => {
            const look = state === null || state === undefined ? null : state.effective
            if (look === null || look === undefined) {
              wallLook = ''
              document.documentElement.removeAttribute('data-xc-wall')
              clearLayers()

              return
            }
            if (look !== wallLook) {
              wallLook = look
              document.documentElement.style.setProperty('--xc-wall-img', `url("${API}/scene/${look}.svg")`)
              document.documentElement.setAttribute('data-xc-wall', '')
            }
            ensureLayers()
            scheduleTidy()
          })
          .catch(() => {})
      }

      /* 表面整理：清大块底色、标题栏磨砂、输入框主题色 */
      const scrubSurfaces = () => {
        const vw = window.innerWidth
        const vh = window.innerHeight
        let budget = 1600
        for (const node of document.body.querySelectorAll('div, section, main, aside, header, nav')) {
          if (budget-- <= 0) break
          if (node.hasAttribute('data-xc-wall-layer')) continue
          if (node.id === BUTTON_ID) continue
          const rect = node.getBoundingClientRect()
          const wide = rect.width >= vw * 0.45 && rect.height >= 80
          const fullHeight = rect.height >= vh * 0.86
          const huge = rect.width >= vw * 0.8 && rect.height >= vh * 0.5
          if (!wide && !fullHeight && !huge) continue
          const computed = getComputedStyle(node)
          const bg = computed.backgroundColor
          if (!bg || bg === 'transparent' || /,\s*0\)$/.test(bg)) continue
          node.style.setProperty('background-color', 'transparent', 'important')
          if (computed.backgroundImage !== 'none') node.style.setProperty('background-image', 'none', 'important')
        }
      }

      const frostTopBars = () => {
        if (!document.documentElement.hasAttribute('data-xc-wall')) return
        const vw = window.innerWidth
        for (const node of document.body.querySelectorAll('div, header')) {
          if (node.id === BUTTON_ID) continue
          if (node.hasAttribute('data-xc-frost')) continue
          const rect = node.getBoundingClientRect()
          if (rect.top > 40) continue
          if (rect.height < 30 || rect.height > 130) continue
          if (rect.width < vw * 0.45) continue
          node.setAttribute('data-xc-frost', '')
        }
      }

      const markComposer = () => {
        if (!document.documentElement.hasAttribute('data-xc-wall')) return
        const vw = window.innerWidth
        const vh = window.innerHeight
        for (const node of document.body.querySelectorAll('div, form')) {
          if (node.id === BUTTON_ID) continue
          if (node.hasAttribute('data-xc-composer')) continue
          if (node.hasAttribute('data-xc-frost')) continue
          const rect = node.getBoundingClientRect()
          if (rect.top < vh * 0.55) continue
          if (rect.height < 60 || rect.height > 240) continue
          if (rect.width < vw * 0.35) continue
          node.setAttribute('data-xc-composer', '')
        }
      }

      let tidyTimer = 0
      const scheduleTidy = () => {
        window.clearTimeout(tidyTimer)
        tidyTimer = window.setTimeout(() => {
          scrubSurfaces()
          frostTopBars()
          markComposer()
        }, 800)
      }

      /* 桌面版折叠按钮 */
      const ensureButton = () => {
        const existing = document.getElementById(BUTTON_ID)
        if (existing) return existing
        const button = document.createElement('button')
        button.id = BUTTON_ID
        button.type = 'button'
        button.title = '收起 / 展开侧边栏'
        button.setAttribute('aria-label', '收起 / 展开侧边栏')
        button.innerHTML = GLYPH
        button.addEventListener('click', event => {
          event.preventDefault()
          event.stopPropagation()
          const live = document.querySelector('[data-sidebar-toggle]')
          if (live) live.click()
        })
        document.body.appendChild(button)
        return button
      }

      const titlebarHeight = () => {
        const raw = getComputedStyle(document.documentElement).getPropertyValue('--dsh-windows-titlebar-height')
        const value = Number.parseFloat(raw)
        return Number.isFinite(value) && value > 0 ? value : 48
      }

      const syncButton = () => {
        if (!isDesktopApp()) {
          document.getElementById(BUTTON_ID)?.remove()
          return
        }
        const button = ensureButton()
        button.style.left = '12px'
        button.style.top = `${Math.round((titlebarHeight() - BOX) / 2)}px`
      }

      const observer = new MutationObserver(() => {
        scheduleTidy()
        syncButton()
      })
      observer.observe(document.body, { childList: true, subtree: true })
      window.addEventListener('resize', scheduleTidy)

      window.setTimeout(() => { scrubSurfaces(); frostTopBars(); markComposer() }, 300)
      window.setTimeout(() => { scrubSurfaces(); frostTopBars(); markComposer() }, 1200)
      window.setTimeout(() => { scrubSurfaces(); frostTopBars(); markComposer() }, 2600)
      syncButton()
      syncWall()
      const wallTimer = window.setInterval(syncWall, 4000)
      // 兜底：React 重渲染偶尔会把底色画回来，低频补一次（不做高频全量扫描）
      const tidyTimerId = window.setInterval(() => { scrubSurfaces(); markComposer() }, 4000)

      ctx.effect(() => () => {
        observer.disconnect()
        window.clearInterval(wallTimer)
        window.clearInterval(tidyTimerId)
        window.clearTimeout(tidyTimer)
        window.removeEventListener('resize', scheduleTidy)
        style.remove()
        clearLayers()
        document.getElementById(BUTTON_ID)?.remove()
        document.documentElement.removeAttribute('data-xc-wall')
        document.documentElement.removeAttribute('data-xc-desktop')
        if (typeof slotOff === 'function') slotOff()
      }, 'xiaoke-clean: chrome')
    }

    /* ------------------------------------------------------------------- apply */

    return {
      name: NS,
      inject: ['slots', 'locale', 'theme'],
      apply(ctx) {
        try {
          ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'xiaoke-look: dictionaries')
          const t = ctx.locale.bind(NS)
          const theme = ctx.theme

          const themeDisposers = []
          const themeIds = new Set()
          let appliedLook = null
          let applying = false
          let lastActiveId = theme.getTheme().active.id
          let veilTimer
          let veilPendingUntil = 0
          // The preference to restore when the look turns off; refreshed while
          // no look is applied so a manual Appearance switch is respected later.
          let savedPreference = theme.getTheme().preference

          ctx.effect(() => () => {
            if (veilTimer !== undefined) window.clearTimeout(veilTimer)
            if (appliedLook !== null) {
              try { theme.setTheme(savedPreference) } catch { /* theme already gone */ }
            }
            for (const dispose of themeDisposers.splice(0)) {
              try { dispose() } catch { /* already disposed */ }
            }
          }, 'xiaoke-look: themes and timers')

          const registerThemes = (looks) => {
            for (const look of looks) {
              if (themeIds.has(look.id)) continue
              try {
                themeDisposers.push(theme.register({
                  id: themeIdOf(look.id),
                  colorScheme: look.mode === 'dark' ? 'dark' : 'light',
                  tokens: look.tokens,
                }))
                themeIds.add(look.id)
              } catch (failure) {
                console.error(`[xiaoke-look] could not register theme for ${look.id}`, failure)
              }
            }
          }

          const applyTheme = (lookId) => {
            if (lookId === appliedLook) return
            applying = true
            try {
              theme.setTheme(themeIdOf(lookId))
              appliedLook = lookId
            } catch (failure) {
              console.error('[xiaoke-look] could not switch theme', failure)
            } finally {
              applying = false
              lastActiveId = theme.getTheme().active.id
            }
          }

          const restoreTheme = () => {
            if (appliedLook === null) return
            applying = true
            try {
              theme.setTheme(savedPreference)
              appliedLook = null
            } catch (failure) {
              console.error('[xiaoke-look] could not restore theme', failure)
            } finally {
              applying = false
              lastActiveId = theme.getTheme().active.id
            }
          }

          const adopt = (state) => {
            const current = store.get()
            store.set({
              ...current,
              look: state.look,
              veil: Date.now() < veilPendingUntil ? current.veil : state.veil,
              effective: state.effective,
            })
            if (state.effective !== null) applyTheme(state.effective)
            else restoreTheme()
          }

          // 外观被外部改掉了（主题服务重放偏好、系统深浅色切换、别的皮肤插件）。
          // 早期版本把这种变化当成「用户手动切换」并把自己关掉，导致主题
          // 偶尔自动消失。这里改成重新套用当前 look；只有 /xiaoke off 或
          // 设置里选「关」才会真正停用。
          ctx.on('theme/change', (snapshot) => {
            if (applying) return
            const activeId = snapshot.active.id
            if (activeId === lastActiveId) return
            lastActiveId = activeId
            if (isOurTheme(activeId)) return
            if (appliedLook === null) {
              savedPreference = snapshot.preference

              return
            }
            applying = true
            try {
              theme.setTheme(themeIdOf(appliedLook))
            } catch (failure) {
              console.error('[xiaoke-look] could not re-assert theme', failure)
            } finally {
              applying = false
              lastActiveId = theme.getTheme().active.id
            }
          })

          actions.setLook = async (value) => {
            const state = await request('/look', { look: value })
            adopt(state)
          }

          const postVeil = (value) => {
            veilPendingUntil = Date.now() + 1500
            if (veilTimer !== undefined) window.clearTimeout(veilTimer)
            veilTimer = window.setTimeout(() => {
              void request('/veil', { veil: value })
                .then(state => adopt(state))
                .catch(() => {})
            }, VEIL_DELAY_MS)
          }

          actions.setVeil = (value) => {
            store.set({ ...store.get(), veil: value })
            postVeil(value)
          }

          const boot = async () => {
            try {
              const data = await request('/bootstrap')
              registerThemes(data.looks)
              const byId = Object.create(null)
              for (const look of data.looks) byId[look.id] = look
              store.set({
                ...store.get(),
                ready: true,
                failed: false,
                version: data.version,
                looks: data.looks,
                byId,
              })
              adopt(data.state)
            } catch (failure) {
              console.error('[xiaoke-look] bootstrap failed', failure)
              store.set({ ...store.get(), ready: true, failed: true })
            }
          }

          const poll = async () => {
            if (document.visibilityState === 'hidden') return
            if (store.get().ready !== true) return
            try {
              const state = await request('/state')
              const current = store.get()
              if (state.look !== current.look || state.veil !== current.veil || state.effective !== current.effective) {
                adopt(state)
              }
            } catch { /* the Host may be restarting; the next tick retries */ }
          }

          ctx.effect(() => {
            const timer = window.setInterval(() => { void poll() }, POLL_MS)
            const wake = () => { void poll() }
            window.addEventListener('focus', wake)
            document.addEventListener('visibilitychange', wake)

            return () => {
              window.clearInterval(timer)
              window.removeEventListener('focus', wake)
              document.removeEventListener('visibilitychange', wake)
            }
          }, 'xiaoke-look: state sync')

          ctx.slots.inject('conversation.hero.frame', () => ctx.slots.register({
            name: 'conversation.hero.frame',
            id: 'xiaoke-scene',
          }, SceneLayer))

          ctx.slots.inject('settings.general.item', () => {
            const off = ctx.slots.register({
              name: 'settings.general.item',
              id: 'xiaoke-look',
              order: 12.5,
              locale: NS,
              inject: () => ({ t }),
            }, LookRow)

            return typeof off === 'function' ? off : () => {}
          })

          void boot()
          /* chrome 暂时由 @local/dsh-clean-v28 提供，合并版待稳定后再启用 */
        } catch (failure) {
          console.error('[xiaoke-look] client mount failed', failure)
        }
      },
    }
  },
})
