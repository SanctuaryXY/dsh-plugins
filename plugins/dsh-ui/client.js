/**
 * dsh-clean — chrome + sidebar type + wallpaper.
 *
 * v19 pulls the sidebar surgery back to the desktop app only:
 *   - browser: the app's own whale/collapse button stays exactly where it is,
 *     the brand row is left alone;
 *   - desktop: the brand band is collapsed and our own button parks in the
 *     title bar (that window has no native collapse control in reach).
 *
 * Radius squaring, the workspace font row and the wallpaper apply everywhere.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-ui',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const STYLE_ID = 'dsh-clean-v28-style'
    const BUTTON_ID = 'dsh-clean-toggle'
    const API = '/xiaoke-look/api'
    const STORE_KEY = 'dsh-clean:workspace-font'
    const VAR = '--dsh-clean-ws-font'
    const MIN = 11
    const MAX = 24
    const DEFAULT = 16
    const BOX = 26
    // 16x16 视图框，显示尺寸 = 绘制尺寸；每个图形单独声明 fill/stroke，
    // 避免被全局 svg 样式填充成实心块
    const GLYPH = `
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <rect x="2.5" y="2.5" width="11" height="11" fill="none" stroke="currentColor"
              stroke-width="1" stroke-linecap="square" />
        <path d="M6.5 2.5v11" fill="none" stroke="currentColor"
              stroke-width="1" stroke-linecap="square" />
      </svg>`

    const isDesktopApp = () => /\bElectron\//.test(window.navigator.userAgent)

    const CSS = `
/* 1. 圆角归零 */
:root,
body {
  --dsw-radius-xs: 0px !important;
  --dsw-radius-sm: 0px !important;
  --dsw-radius-md: 0px !important;
  --dsw-radius-lg: 0px !important;
  --dsw-radius-xl: 0px !important;
  --dsw-radius-panel: 0px !important;
}

/* 2. 胶囊圆角压平 */
[class*="_pill_"],
[class*="_tag_"],
[class*="_tab_"],
[class*="_tabs_"],
[class*="_button_"],
[class*="_bubble_"] {
  border-radius: 0 !important;
}

/* 3. 桌面版才动侧栏：隐藏品牌字标、压掉品牌空带 */
html[data-dsh-desktop] [class*="_brand"],
html[data-dsh-desktop] [class*="_buildVersion"] {
  display: none !important;
}

html[data-dsh-desktop] [class*="_root"]:not([class*="_collapsed"]) > [class*="_logoRow"] {
  height: 0 !important;
  min-height: 0 !important;
  padding: 0 !important;
  margin: 0 !important;
  overflow: hidden !important;
}

/* 4. 桌面版自建按钮 */
html[data-dsh-desktop] #${BUTTON_ID} {
  position: fixed;
  z-index: 30;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: ${BOX}px;
  height: ${BOX}px;
  padding: 0;
  margin: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  color: var(--dsw-alias-label-tertiary, #888);
  cursor: pointer;
  -webkit-app-region: no-drag;
}
html[data-dsh-desktop] #${BUTTON_ID}:hover {
  color: var(--dsw-alias-label-primary, #222);
  background: color-mix(in srgb, currentColor 10%, transparent);
}
html[data-dsh-desktop] #${BUTTON_ID} svg {
  width: 16px;
  height: 16px;
  display: block;
  fill: none;
  stroke: currentColor;
}

/* 5. dock 列头竖线 */
[data-dockkit-host="dock"][data-dockkit-column="0"] > [class*="_tabHost_"] {
  border-left: 0 !important;
}

/* 6. 工作区 / 会话行字号 */
[data-sidebar-scrollport] [class*="_title"],
[class*="_projectRow"] [class*="_title"],
[class*="_sessionRow"] [class*="_title"] {
  font-size: var(--dsh-clean-ws-font, 16px) !important;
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

/* 7. 整窗壁纸：两层 —— 模糊的一层铺满打底，清晰的一层按 contain 叠在上面。
      注意：不修改 body 子元素的 position / z-index，否则会破坏应用的布局链。 */
body {
  isolation: isolate;
}
[data-dsh-wall-layer] {
  position: fixed;
  inset: 0;
  pointer-events: none;
  background-repeat: no-repeat;
  background-image: var(--dsh-wall-img);
  opacity: var(--dsh-wall-opacity, 1);
  transition: opacity 180ms ease;
}
#dsh-wall-blur {
  z-index: -2;
  background-size: cover;
  background-position: right center;
  filter: blur(26px) saturate(0.95) brightness(1.04);
  transform: scale(1.12);
}
#dsh-wall-art {
  z-index: -1;
  /* 顶部对齐：图的上边缘落在窗口最上方，被顶部菜单条盖住，
     不会再在工作区那里露出生硬的截断线 */
  background-size: auto 100%;
  background-position: right top;
  /* 浏览器没有不透明菜单条时，留一点顶边渐隐兜底 */
  -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 6%, #000 100%);
  mask-image: linear-gradient(to bottom, transparent 0, #000 6%, #000 100%);
}

html,
body {
  background-color: var(--dsw-alias-bg-base, #f6f1e7) !important;
}

/* 7.1 隐藏小克自己那张只铺会话区的插画，避免和整窗壁纸错位 */
html[data-dsh-wall] .xkl-img,
html[data-dsh-wall] .xkl-back {
  display: none !important;
}

/* 7.2 顶部标题栏磨砂玻璃 */
[data-dsh-frost] {
  -webkit-backdrop-filter: blur(10px) saturate(1.1) !important;
  backdrop-filter: blur(10px) saturate(1.1) !important;
  background: color-mix(in srgb, var(--dsw-alias-bg-base, #f6f1e7) 45%, transparent) !important;
}

/* 7.3 输入框改用主题色 */
[data-dsh-composer] {
  background: color-mix(in srgb, var(--dsw-alias-bg-base, #f6f1e7) 90%, transparent) !important;
  -webkit-backdrop-filter: blur(6px) !important;
  backdrop-filter: blur(6px) !important;
  border-color: transparent !important;
  box-shadow: none !important;
}

/* 7.4 会话区这些稳定属性/类名直接透明，不依赖尺寸判断 */
html[data-dsh-wall] [data-conversation-region],
html[data-dsh-wall] [data-conversation-scroll],
html[data-dsh-wall] [class*="_scrollBody"],
html[data-dsh-wall] [class*="_conversationRoot"],
html[data-dsh-wall] [class*="_transcript"] {
  background: transparent !important;
  background-image: none !important;
}

/* 8. 表面透出壁纸：只清底色，不动 position / z-index。
      精确到布局列：AppFrame 的 centerCol / sidebarCol 才是刷底色的地方，
      不能用 [class*="_root"] 一刀切（很多弹窗组件也叫 .root）。 */
body > *:not([data-dsh-wall-layer]) {
  background: transparent !important;
}
html[data-dsh-wall] [class*="_centerCol"],
html[data-dsh-wall] [class*="_sidebarCol"],
html[data-dsh-wall] [class*="_centerCol"] [class*="_root"] {
  background: transparent !important;
  background-image: none !important;
}
`

    const readSize = () => {
      const raw = Number(window.localStorage.getItem(STORE_KEY))
      return Number.isFinite(raw) && raw >= MIN && raw <= MAX ? raw : DEFAULT
    }

    const applySize = size => {
      document.documentElement.style.setProperty(VAR, `${size}px`)
    }

    /* 壁纸透明度（0-100） */
    const OPACITY_KEY = 'dsh-ui:wall-opacity'
    const OPACITY_VAR = '--dsh-wall-opacity'

    const readOpacity = () => {
      const raw = Number(window.localStorage.getItem(OPACITY_KEY))
      return Number.isFinite(raw) && raw >= 0 && raw <= 100 ? raw : 100
    }

    const applyOpacity = value => {
      document.documentElement.style.setProperty(OPACITY_VAR, String(value / 100))
    }

    function WallOpacityRow() {
      const [value, setValue] = React.useState(readOpacity)

      const commit = next => {
        const v = Math.min(100, Math.max(0, Math.round(next)))
        setValue(v)
        window.localStorage.setItem(OPACITY_KEY, String(v))
        applyOpacity(v)
      }

      return h('div', { style: { display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 0' } },
        h('div', { style: { flex: '1 1 auto', minWidth: 0 } },
          h('div', { style: { fontSize: '14px', lineHeight: '22px', color: 'var(--dsw-alias-label-primary)' } }, '壁纸透明度'),
          h('div', { style: { fontSize: '12px', lineHeight: '18px', color: 'var(--dsw-alias-label-tertiary)' } },
            '调低可减轻插画与文字的重叠'),
        ),
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', flex: 'none' } },
          h('input', {
            type: 'range',
            min: 0,
            max: 100,
            step: 1,
            value,
            'aria-label': '壁纸透明度',
            onChange: event => commit(Number(event.target.value)),
            style: { width: '150px' },
          }),
          h('span', {
            style: {
              minWidth: '44px',
              textAlign: 'right',
              fontSize: '13px',
              fontVariantNumeric: 'tabular-nums',
              color: 'var(--dsw-alias-label-secondary)',
            },
          }, `${value}%`),
        ),
      )
    }

    function WorkspaceFontRow() {
      const [size, setSize] = React.useState(readSize)

      const commit = next => {
        const value = Math.min(MAX, Math.max(MIN, Math.round(next)))
        setSize(value)
        window.localStorage.setItem(STORE_KEY, String(value))
        applySize(value)
      }

      return h('div', { style: { display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 0' } },
        h('div', { style: { flex: '1 1 auto', minWidth: 0 } },
          h('div', { style: { fontSize: '14px', lineHeight: '22px', color: 'var(--dsw-alias-label-primary)' } }, '工作区字号'),
          h('div', { style: { fontSize: '12px', lineHeight: '18px', color: 'var(--dsw-alias-label-tertiary)' } },
            '左侧工作区与会话列表的文字大小'),
        ),
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', flex: 'none' } },
          h('input', {
            type: 'range',
            min: MIN,
            max: MAX,
            step: 1,
            value: size,
            'aria-label': '工作区字号',
            onChange: event => commit(Number(event.target.value)),
            style: { width: '150px' },
          }),
          h('span', {
            style: {
              minWidth: '44px',
              textAlign: 'right',
              fontSize: '13px',
              fontVariantNumeric: 'tabular-nums',
              color: 'var(--dsw-alias-label-secondary)',
            },
          }, `${size}px`),
        ),
      )
    }

    const titlebarHeight = () => {
      const raw = getComputedStyle(document.documentElement).getPropertyValue('--dsh-windows-titlebar-height')
      const value = Number.parseFloat(raw)
      return Number.isFinite(value) && value > 0 ? value : 48
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        applySize(readSize())
        applyOpacity(readOpacity())
        if (isDesktopApp()) document.documentElement.setAttribute('data-dsh-desktop', '')

        ctx.effect(() => {
          const style = document.createElement('style')
          style.id = STYLE_ID
          style.dataset.plugin = 'dsh-clean-v28'
          style.textContent = CSS
          document.head.appendChild(style)

          const ensureButton = () => {
            const existing = document.getElementById(BUTTON_ID)
            if (existing) return existing

            const next = document.createElement('button')
            next.id = BUTTON_ID
            next.type = 'button'
            next.title = '收起 / 展开侧边栏'
            next.setAttribute('aria-label', '收起 / 展开侧边栏')
            next.innerHTML = GLYPH
            next.addEventListener('click', event => {
              event.preventDefault()
              event.stopPropagation()
              const live = document.querySelector('[data-sidebar-toggle]')
              if (live) live.click()
            })
            document.body.appendChild(next)

            return next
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

          // 把大面积的实心底色/渐变清掉，壁纸才能真的透出来。
          // 只清“布局壳层”，弹窗、菜单、固定定位的浮层一律放过。
          const scrubSurfaces = () => {
            if (!document.documentElement.hasAttribute('data-dsh-wall')) return

            const vw = window.innerWidth
            const vh = window.innerHeight
            const nodes = document.body.querySelectorAll('div, section, main, aside, header, nav')
            let budget = 2000

            for (const node of nodes) {
              if (budget-- <= 0) break
              if (node.id === BUTTON_ID) continue

              // 弹窗/对话框内部不动
              if (node.closest('[role="dialog"], [aria-modal="true"]') !== null) continue

              const rect = node.getBoundingClientRect()
              const fullHeightColumn = rect.height >= vh * 0.75
              const hugeShell = rect.width >= vw * 0.8 && rect.height >= vh * 0.5
              if (!fullHeightColumn && !hugeShell) continue

              const style = getComputedStyle(node)
              // 固定定位的浮层（设置面板、菜单、通知）保留自身底色
              if (style.position === 'fixed') continue
              if (style.backdropFilter && style.backdropFilter !== 'none') continue

              const bg = style.backgroundColor
              const bgImage = style.backgroundImage
              const hasColor = Boolean(bg) && bg !== 'transparent' && !/,\s*0\)$/.test(bg)
              const hasImage = Boolean(bgImage) && bgImage !== 'none'
              if (!hasColor && !hasImage) continue

              if (hasColor) node.style.setProperty('background-color', 'transparent', 'important')
              if (hasImage) node.style.setProperty('background-image', 'none', 'important')
            }
          }

          // 顶部标题栏加磨砂：只挑视口上方、够宽、高度像一条栏的块
          const frostTopBars = () => {
            if (!document.documentElement.hasAttribute('data-dsh-wall')) return

            const vw = window.innerWidth
            for (const node of document.body.querySelectorAll('div, header')) {
              if (node.id === BUTTON_ID) continue

              const rect = node.getBoundingClientRect()
              if (rect.top > 40) continue
              if (rect.height < 30 || rect.height > 130) continue
              if (rect.width < vw * 0.45) continue
              if (node.hasAttribute('data-dsh-frost')) continue

              node.setAttribute('data-dsh-frost', '')
            }
          }

          // 两层壁纸节点：模糊底层 + 清晰上层
          const ensureWallLayers = () => {
            for (const id of ['dsh-wall-blur', 'dsh-wall-art']) {
              if (document.getElementById(id) !== null) continue
              const layer = document.createElement('div')
              layer.id = id
              layer.setAttribute('data-dsh-wall-layer', '')
              document.body.prepend(layer)
            }
          }

          const removeWallLayers = () => {
            document.getElementById('dsh-wall-blur')?.remove()
            document.getElementById('dsh-wall-art')?.remove()
          }

          // 输入区：从真实的输入元素往上找一层作为容器，只染这一层，
          // 避免命中横跨整列的大容器（那会把右侧空白也框起来）
          const markComposer = () => {
            if (!document.documentElement.hasAttribute('data-dsh-wall')) return

            const anchor = document.querySelector('textarea, [contenteditable="true"]')
            if (anchor === null) return

            let node = anchor
            for (let depth = 0; depth < 6 && node !== null; depth += 1) {
              const rect = node.getBoundingClientRect()
              if (rect.width > 240 && rect.height > 40) break
              node = node.parentElement
            }

            if (node === null || node === document.body) return
            if (node.hasAttribute('data-dsh-composer')) return

            node.setAttribute('data-dsh-composer', '')
          }

          /* 静态化：取回场景 SVG，去掉 SMIL / CSS 动画后转成 blob URL，
             这样壁纸是一张静止图，不再每帧重绘 */
          const sceneUrls = new Map()
          const stripAnimation = (svg) => svg
            .replace(/<animate[\s\S]*?<\/animate>/gi, '')
            .replace(/<animateTransform[\s\S]*?<\/animateTransform>/gi, '')
            .replace(/<animateMotion[\s\S]*?<\/animateMotion>/gi, '')
            .replace(/<set\b[^>]*\/>/gi, '')
            .replace(/@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/gi, '')
            .replace(/animation\s*:[^;}]*;?/gi, '')

          const staticScene = async (look) => {
            if (sceneUrls.has(look)) return sceneUrls.get(look)
            try {
              const response = await fetch(`${API}/scene/${look}.svg`, { headers: { 'x-xiaoke-look': '1' } })
              if (!response.ok) return null
              const svg = stripAnimation(await response.text())
              const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
              sceneUrls.set(look, url)

              return url
            } catch {
              return null
            }
          }

          let wallLook = ''
          const syncWall = async () => {
            try {
              const response = await fetch(`${API}/state`, { headers: { 'x-xiaoke-look': '1' } })
              if (!response.ok) return
              const state = await response.json()
              const look = state === null || state === undefined ? null : state.effective

              if (look === null || look === undefined) {
                wallLook = ''
                document.documentElement.removeAttribute('data-dsh-wall')
                removeWallLayers()

                return
              }

              if (look === wallLook) return
              wallLook = look

              const url = await staticScene(look)
              document.documentElement.style.setProperty('--dsh-wall-img', `url("${url === null ? `${API}/scene/${look}.svg` : url}")`)
              document.documentElement.setAttribute('data-dsh-wall', '')
              ensureWallLayers()

              scrubSurfaces()
              frostTopBars()
              markComposer()
              window.setTimeout(scrubSurfaces, 800)
              window.setTimeout(markComposer, 900)
              window.setTimeout(scrubSurfaces, 2200)
            } catch { /* 宿主可能正在重启，下一轮再试 */ }
          }

          /* 事件驱动：点击/按键/焦点变化时立刻对齐一次，
             不再每 1.5s / 5s 定时巡逻；只保留 30s 的兜底轮询 */
          let lastPoke = 0
          let wallBusy = false
          const poke = () => {
            const now = Date.now()
            if (now - lastPoke < 400) return
            lastPoke = now
            syncButton()
            if (!wallBusy) {
              wallBusy = true
              syncWall().finally(() => { wallBusy = false })
            }
          }

          window.addEventListener('resize', () => { poke(); scrubSurfaces(); markComposer() })
          document.addEventListener('pointerdown', poke, true)
          document.addEventListener('click', poke, true)
          document.addEventListener('keydown', poke, true)
          syncButton()
          wallBusy = true
          syncWall().finally(() => { wallBusy = false })

          /* 切换会话 / 新会话时，React 会重建一层带底色的表面。
             防抖从 600ms 降到 180ms，并在窗口重新获得焦点时立刻补一次，
             避免"要过一会壁纸才出来"。 */
          let tidyTimer = 0
          const tidyNow = () => {
            window.clearTimeout(tidyTimer)
            if (!document.documentElement.hasAttribute('data-dsh-wall')) return
            ensureWallLayers()
            scrubSurfaces()
            markComposer()
          }
          const scheduleTidy = () => {
            if (document.visibilityState === 'hidden') return
            if (!document.documentElement.hasAttribute('data-dsh-wall')) return
            window.clearTimeout(tidyTimer)
            tidyTimer = window.setTimeout(tidyNow, 180)
          }
          const observer = new MutationObserver(() => {
            scheduleTidy()
            syncButton()
          })
          observer.observe(document.body, { childList: true, subtree: true })
          const onFocus = () => { tidyNow(); poke() }
          window.addEventListener('focus', onFocus)
          document.addEventListener('visibilitychange', onFocus)
          const wallTimer = window.setInterval(syncWall, 30000)

          const slot = ctx.slots.inject('settings.general.item', () => ctx.slots.register({
            name: 'settings.general.item',
            id: 'dsh-clean-workspace-font',
            order: 11.5,
          }, WorkspaceFontRow))

          const opacitySlot = ctx.slots.inject('settings.general.item', () => ctx.slots.register({
            name: 'settings.general.item',
            id: 'dsh-ui-wall-opacity',
            order: 11.6,
          }, WallOpacityRow))

          return () => {
            window.clearInterval(wallTimer)
            window.clearTimeout(tidyTimer)
            observer.disconnect()
            window.removeEventListener('focus', onFocus)
            document.removeEventListener('visibilitychange', onFocus)
            document.removeEventListener('pointerdown', poke, true)
            document.removeEventListener('click', poke, true)
            document.removeEventListener('keydown', poke, true)
            for (const url of sceneUrls.values()) URL.revokeObjectURL(url)
            sceneUrls.clear()
            style.remove()
            document.getElementById(BUTTON_ID)?.remove()
            removeWallLayers()
            document.documentElement.removeAttribute('data-dsh-wall')
            document.documentElement.removeAttribute('data-dsh-desktop')
            if (typeof slot === 'function') slot()
            if (typeof opacitySlot === 'function') opacitySlot()
          }
        }, 'dsh-ui: chrome')
      },
    }
  },
})
