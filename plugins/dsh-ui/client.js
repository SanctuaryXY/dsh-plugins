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
  left: 0;
  top: 0;
  /* 不用 inset:0 —— 应用里存在 transform/zoom 类祖先时，fixed 元素的包含块
     会变成那个祖先，尺寸就停在旧窗口大小（实测 1282x822 vs 视口 1536x824），
     右侧露出一条底色。视口单位不受包含块影响。 */
  width: 100vw;
  height: 100vh;
  pointer-events: none;
  background-repeat: no-repeat;
  /* 兜底底色 = 原画纸色：边缘万一有没铺到的区域，也不会露出主题底色形成"白框" */
  background-color: var(--dsh-wall-paper-color, transparent);
  background-image: var(--dsh-wall-img);
  opacity: var(--dsh-wall-opacity, 1);
  transition: opacity 180ms ease;
}
#dsh-wall-art {
  z-index: -1;
  /* 整张图是按窗口尺寸合成的，直接 100% 100% 贴合，不裁切、不缩放。
     第一层是遮罩色（会随 /xiaoke 的 veil 变化），第二层才是图 ——
     这样顶栏、侧栏、会话区看到的是同一份遮罩，不会再不同步。 */
  background-image: linear-gradient(var(--dsh-wall-veil-color, transparent), var(--dsh-wall-veil-color, transparent)), var(--dsh-wall-img);
  /* cover 而不是 100% 100%：窗口尺寸刚变、新图还没合并好的那几百毫秒里，
     旧图是等比例放大（看起来像轻微推近），不会被拉扁或撑长。
     合成完成后的图与窗口同尺寸，cover 等价于精确贴合。 */
  /* auto 100%：高度贴合、宽度等比，窗口变宽时只在左侧露出纸色（有兜底色），
     不会拉伸、不会推近；配合"只合成一次"就完全没有 resize 的过渡。 */
  background-size: auto 100%;
  background-position: right center;
}

html,
body {
  background-color: var(--dsw-alias-bg-base, #f6f1e7) !important;
}

/* 7.1 隐藏小克自己那张只铺会话区的插画，避免和整窗壁纸错位 */
html[data-dsh-wall] .xkl-img,
html[data-dsh-wall] .xkl-back,
html[data-dsh-wall] .xkl-veil,
html[data-dsh-wall] .xkl-textback {
  display: none !important;
}

/* 7.2 顶部标题栏磨砂玻璃 */
[data-dsh-frost] {
  /* 按需求彻底去掉磨砂：不模糊、不留底色，标题栏直接透出壁纸 */
  -webkit-backdrop-filter: none !important;
  backdrop-filter: none !important;
  background: transparent !important;
}

/* 7.3 输入框改用主题色 */
[data-dsh-composer] {
  background: color-mix(in srgb, var(--dsw-alias-bg-base, #f6f1e7) 90%, transparent) !important;
  -webkit-backdrop-filter: blur(6px) !important;
  backdrop-filter: blur(6px) !important;
  border-color: transparent !important;
  box-shadow: none !important;
}

/* 7.3.1 代码块卡片：默认是纯白 rgb(249,250,251)，压在壁纸上就是一块白板。
       改成半透明让它跟壁纸融合，同时保留足够对比度给代码文字。 */
html[data-dsh-wall] .md-code-block,
html[data-dsh-wall] [class*="md-code-block"] {
  background: color-mix(in srgb, var(--dsw-alias-bg-module-platform, #fbfaf8) 68%, transparent) !important;
  box-shadow: inset 0 0 0 0.5px color-mix(in srgb, var(--dsw-alias-border-l3, #9a8f86) 22%, transparent) !important;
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
          style.textContent = CSS + `
/* ===== 输入区（小克壁纸主题适配） =====
   目标：输入卡、token 栏、页面底部三者用同一层实色，之间不留缝；
   但输入卡左右两侧的留白要保留壁纸。 */

/* 1. 输入卡：实色底 + 细边线。
   低透明度的背景会和下面内容透叠，所以这里用不透明色。 */
div[class*="_card"]:has([role="textbox"][class*="_input"]) {
  background: var(--dsw-alias-bg-base, #f8f3ea) !important;
  -webkit-backdrop-filter: none !important;
  backdrop-filter: none !important;
  /* 保持 1px 不加粗。
     之前缺边不是颜色问题：卡片是 content-box，加 1px 边框后总宽多出 2px，
     新会话首页的容器把它裁掉了，所以只有那页缺边（会话内宽度约束不同，正常）。
     border-box 让边框吃进原宽度，四边都能画出来。 */
  box-sizing: border-box !important;
  border: 1px solid rgba(60, 48, 32, 0.32) !important;
}

/* 2. 输入区本身透明，避免在卡片里出现第二条色带 */
div[class*="_card"]:has([role="textbox"][class*="_input"]) [class*="_input"] {
  background: transparent !important;
  background-image: none !important;
}

/* 3. token 栏：实心；向上补一条盖住它与输入卡之间的缝。
   不要加向下的阴影——它会在右下方露出一个方块，
   底部区域统一交给第 4 条的渐变处理。 */
div[class*="_dock"],
[data-composer-stat] {
  background: var(--dsw-alias-bg-base, #f8f3ea) !important;
  -webkit-backdrop-filter: none !important;
  backdrop-filter: none !important;
  box-shadow: 0 -28px 0 var(--dsw-alias-bg-base, #f8f3ea) !important;
}

/* 4. 输入区容器底部：只补最底下一小条（约 6px），填住 token 栏到窗口下沿的缝。
   高度不能大——_root 的底部紧挨着 token 栏，超过 ~8px 就会把 token 栏盖住。
   左右缩进 16px 抵消 _root 的内边距，避免右侧露出一小块色块。 */
div[class*="_root"]:has([role="textbox"][class*="_input"]) {
  position: relative;
}
div[class*="_root"]:has([role="textbox"][class*="_input"])::after {
  content: '';
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: 0;
  height: 6px;
  background: var(--dsw-alias-bg-base, #f8f3ea);
  pointer-events: none;
}
`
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
          const clearSurface = (node, vw, vh) => {
            if (!(node instanceof Element)) return
            if (node.id === BUTTON_ID) return
            if (node.hasAttribute('data-dsh-wall-layer')) return
            // 弹窗/对话框内部不动
            if (node.closest('[role="dialog"], [aria-modal="true"]') !== null) return

            const rect = node.getBoundingClientRect()
            const fullHeightColumn = rect.height >= vh * 0.75
            const hugeShell = rect.width >= vw * 0.8 && rect.height >= vh * 0.5
            if (!fullHeightColumn && !hugeShell) return

            const style = getComputedStyle(node)
            // 固定定位的浮层（设置面板、菜单、通知）保留自身底色
            if (style.position === 'fixed') return
            if (style.backdropFilter && style.backdropFilter !== 'none') return

            const bg = style.backgroundColor
            const bgImage = style.backgroundImage
            const hasColor = Boolean(bg) && bg !== 'transparent' && !/,\s*0\)$/.test(bg)
            const hasImage = Boolean(bgImage) && bgImage !== 'none'
            if (!hasColor && !hasImage) return

            if (hasColor) node.style.setProperty('background-color', 'transparent', 'important')
            if (hasImage) node.style.setProperty('background-image', 'none', 'important')
          }

          const scrubSurfaces = () => {
            if (!document.documentElement.hasAttribute('data-dsh-wall')) return

            const vw = window.innerWidth
            const vh = window.innerHeight
            let budget = 2000
            for (const node of document.body.querySelectorAll('div, section, main, aside, header, nav')) {
              if (budget-- <= 0) break
              clearSurface(node, vw, vh)
            }
          }

          /* 待清理队列 + 下一帧执行。放在这里（而不是 observer 附近），
             是因为 showWall 在启动路径上会先于 observer 定义被调用。 */
          const pendingRoots = new Set()
          let scrubRaf = 0
          const flushScrub = () => {
            scrubRaf = 0
            if (!document.documentElement.hasAttribute('data-dsh-wall')) return
            const roots = [...pendingRoots]
            pendingRoots.clear()
            for (const root of roots) scrubSubtree(root)
            markComposer()
          }
          const requestScrub = () => {
            if (pendingRoots.size === 0) return
            if (scrubRaf !== 0) return
            scrubRaf = window.requestAnimationFrame(flushScrub)
          }
          /* 只清刚插入的那棵子树 —— 切会话时 React 新建的容器在下一帧就被处理。 */
          const scrubSubtree = (root) => {
            if (!document.documentElement.hasAttribute('data-dsh-wall')) return
            if (!(root instanceof Element)) return

            const vw = window.innerWidth
            const vh = window.innerHeight
            let budget = 160
            const stack = [root]
            while (stack.length > 0 && budget-- > 0) {
              const node = stack.pop()
              clearSurface(node, vw, vh)
              for (const child of node.children) {
                if (child.localName !== 'style' && child.localName !== 'script') stack.push(child)
              }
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
            if (document.getElementById('dsh-wall-art') !== null) return
            const layer = document.createElement('div')
            layer.id = 'dsh-wall-art'
            layer.setAttribute('data-dsh-wall-layer', '')
            document.body.prepend(layer)
          }

          const removeWallLayers = () => {
            document.getElementById('dsh-wall-art')?.remove()
            document.getElementById('dsh-wall-blur')?.remove()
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

          /* 场景 SVG 直接渲染成**一整张静态图**：纸面、飘叶、插画都在同一张里。
             叶子本来就在插画那个 <svg class="pic"> 里，靠 overflow="visible"
             画到画面左侧，所以不需要分层、也不需要抠图。
             动画被剥掉 → 叶子静止，合成和滚动都是零成本。 */
          const sceneUrls = new Map()
          const stripAnimation = (svg) => svg
            .replace(/<animate[\s\S]*?<\/animate>/gi, '')
            .replace(/<animateTransform[\s\S]*?<\/animateTransform>/gi, '')
            .replace(/<animateMotion[\s\S]*?<\/animateMotion>/gi, '')
            .replace(/<set\b[^>]*\/>/gi, '')
            .replace(/@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/gi, '')
            .replace(/animation\s*:[^;}]*;?/gi, '')

          /* 缓存：{ w, h, look, art }。窗口尺寸变了就重合成。 */
          const WALL_CACHE_KEY = 'dsh-ui:wall-cache:v11'
          const LEGACY_CACHE_KEYS = [
            'dsh-ui:wall-cache',
            'dsh-ui:wall-cache:v2',
            'dsh-ui:wall-cache:v3',
            'dsh-ui:wall-cache:v4',
            'dsh-ui:wall-cache:v5',
            'dsh-ui:wall-cache:v6',
            'dsh-ui:wall-cache:v7',
            'dsh-ui:wall-cache:v8',
          ]
          let wallCache = null
          let wallCacheLoaded = false
          const loadWallCache = () => {
            if (wallCacheLoaded) return wallCache
            wallCacheLoaded = true
            try {
              const raw = window.localStorage.getItem(WALL_CACHE_KEY)
              if (raw !== null) {
                const parsed = JSON.parse(raw)
                if (typeof parsed === 'object' && parsed !== null
                  && typeof parsed.art === 'string'
                  && typeof parsed.look === 'string') {
                  wallCache = parsed
                }
              }
            } catch {
              wallCache = null
            }

            return wallCache
          }
          const writeWallCache = (look, art, paper) => {
            wallCache = { look, art, paper }
            wallCacheLoaded = true
            try {
              window.localStorage.setItem(WALL_CACHE_KEY, JSON.stringify(wallCache))
              for (const legacy of LEGACY_CACHE_KEYS) window.localStorage.removeItem(legacy)
            } catch { /* 配额或隐私模式：缓存只是优化 */ }
          }

          const sceneSvg = async (look) => {
            if (sceneUrls.has(look)) return sceneUrls.get(look)
            try {
              const response = await fetch(`${API}/scene/${look}.svg`, { headers: { 'x-xiaoke-look': '1' } })
              if (!response.ok) return null
              const raw = await response.text()
              sceneUrls.set(look, raw)

              return raw
            } catch {
              return null
            }
          }

          /* 按窗口尺寸合成一张图：根 svg 的 width/height 换成像素值，
             根级 rect 铺满纸面，.pic 里的插画右对齐、叶子溢出到左侧。 */
          const REF_WIDTH = 3440
          const REF_HEIGHT = 1440
          const composeScene = async (rawText) => {
            const width = REF_WIDTH
            const height = REF_HEIGHT
            const sized = stripAnimation(rawText).replace(/<svg([^>]*)>/i, (tag, attrs) => {
              const cleaned = attrs.replace(/\s(width|height)\s*=\s*"[^"]*"/gi, '')

              return `<svg${cleaned} width="${width}" height="${height}">`
            })
            const url = URL.createObjectURL(new Blob([sized], { type: 'image/svg+xml' }))
            const image = new Image()
            image.src = url
            try {
              await image.decode()
              const canvas = document.createElement('canvas')
              canvas.width = width
              canvas.height = height
              const ctx = canvas.getContext('2d')
              ctx.drawImage(image, 0, 0, width, height)
              /* 左上角就是纸面：遮罩色取它，顶栏和会话区才不会洗出两种颜色 */
              const paperPixel = ctx.getImageData(2, 2, 1, 1).data
              const paper = [paperPixel[0], paperPixel[1], paperPixel[2]]

              return { art: canvas.toDataURL('image/webp', 0.86), paper }
            } catch {
              return null
            } finally {
              URL.revokeObjectURL(url)
            }
          }

          /* 贴图：只有一个变量、一个层。 */
          const showWall = (artUrl, paper, veil) => {
            const root = document.documentElement
            root.style.setProperty('--dsh-wall-img', `url("${artUrl}")`)
            const alpha = Math.min(1, Math.max(0, typeof veil === 'number' ? veil : 0))
            const paperColor = Array.isArray(paper) && paper.length === 3 ? paper : null
            if (paperColor !== null) {
              root.style.setProperty(
                '--dsh-wall-paper-color',
                `rgb(${paperColor[0]}, ${paperColor[1]}, ${paperColor[2]})`,
              )
            }
            root.style.setProperty(
              '--dsh-wall-veil-color',
              alpha > 0.001 && paperColor !== null
                ? `rgba(${paperColor[0]}, ${paperColor[1]}, ${paperColor[2]}, ${alpha})`
                : 'transparent',
            )
            root.setAttribute('data-dsh-wall', '')
            ensureWallLayers()
            /* 启动时界面可能先于壁纸渲染完：补几拍把已经画好却没清理过的表面捞回来 */
            requestScrub()
            scrubSurfaces()
            markComposer()
            window.requestAnimationFrame(() => { flushScrub(); scrubSurfaces(); markComposer() })
            window.setTimeout(() => { scrubSurfaces(); frostTopBars(); markComposer() }, 260)
            window.setTimeout(() => { scrubSurfaces(); markComposer() }, 900)
          }

          let wallLook = ''
          let wallVeil = ''
          const syncWall = async () => {
            try {
              const response = await fetch(`${API}/state`, { headers: { 'x-xiaoke-look': '1' } })
              if (!response.ok) return
              const state = await response.json()
              const look = state === null || state === undefined ? null : state.effective
              const veil = typeof state?.veil === 'number' ? state.veil : 0
              const veilKey = veil.toFixed(3)

              if (look === null || look === undefined) {
                wallLook = ''
                wallVeil = ''
                document.documentElement.removeAttribute('data-dsh-wall')
                removeWallLayers()

                return
              }

              /* 只和 look / 遮罩值有关：窗口尺寸变了也不需要重新合成（CSS 等比缩放） */
              const lookChanged = look !== wallLook
              const veilChanged = veilKey !== wallVeil
              if (!lookChanged && !veilChanged) return
              wallLook = look
              wallVeil = veilKey

              const cached = loadWallCache()
              if (cached !== null && cached.look === look) {
                /* 遮罩是纯 CSS 变量，改它不需要重合成 */
                showWall(cached.art, cached.paper, veil)

                return
              }

              const raw = await sceneSvg(look)
              const composed = raw === null ? null : await composeScene(raw)
              if (composed === null) {
                showWall(`${API}/scene/${look}.svg`, null, veil)

                return
              }
              writeWallCache(look, composed.art, composed.paper)
              if (wallLook === look) showWall(composed.art, composed.paper, veil)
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

          /* resize 时 React 还没重排完，当次扫一遍扫不到重排后刷出的底色；
             之后只能等 MutationObserver（纯样式变化要等 400ms 兜底）。
             所以在 resize 后连续补几拍，消掉"缩放瞬间闪一下"。 */
          let resizeTimer = 0
          let resizeSettle = 0
          window.addEventListener('resize', () => {
            syncButton()
            scrubSurfaces()
            markComposer()
            window.requestAnimationFrame(() => { scrubSurfaces(); markComposer() })
            window.clearTimeout(resizeTimer)
            /* 尺寸变化不再需要重新合成：图是固定参考尺寸，靠 CSS 等比缩放 */
            resizeTimer = window.setTimeout(() => { scrubSurfaces(); frostTopBars(); markComposer() }, 120)
            window.clearTimeout(resizeSettle)
            resizeSettle = window.setTimeout(() => { scrubSurfaces(); markComposer() }, 380)
          })
          document.addEventListener('pointerdown', poke, true)
          document.addEventListener('click', poke, true)
          document.addEventListener('keydown', poke, true)
          syncButton()
          /* 第一帧就用上次缓存的壁纸铺上（同步、零网络），随后再和 Host 对状态；
             对上了就是零成本确认，对不上才换图。 */
          const warm = loadWallCache()
          if (warm !== null
            && warm.w === Math.round(window.innerWidth)
            && warm.h === Math.round(window.innerHeight)) {
            showWall(warm.art, warm.paper, warm.veil)
            console.info('[dsh-ui] wallpaper from cache at', Math.round(performance.now()), 'ms')
          }
          wallBusy = true
          syncWall().finally(() => { wallBusy = false })

          /* 切换会话 / 新会话时，React 会重建一层带底色的表面。
             现在不再等 180ms 全量补扫：把新增节点收集起来，下一帧就地清掉，
             感知上就是"立刻"，而且每次只扫新增子树（开销比全量小得多）。
             180ms 的全量 tidy 只作为兜底，保留但降级为保底手段。 */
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
            tidyTimer = window.setTimeout(tidyNow, 400)
          }

          const observer = new MutationObserver((records) => {
            syncButton()
            let addedAny = false
            for (const record of records) {
              for (const node of record.addedNodes) {
                if (node.nodeType !== 1) continue
                if (node.hasAttribute('data-dsh-wall-layer')) continue
                addedAny = true
                /* 壁纸还没贴上时也要收：这些节点会留在队列里，
                   等 showWall 贴完壁纸后由它统一冲刷（启动时标题栏不透明就是这样漏掉的）。 */
                pendingRoots.add(node)
              }
            }
            if (addedAny) {
              requestScrub()

              return
            }
            /* 没有新增节点（只是样式/文本变化）时，才退回低频全量兜底 */
            scheduleTidy()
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
