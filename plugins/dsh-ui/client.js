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
   边线用伪元素画：不占布局，首页容器按宽度裁剪时也不会缺边。 */
div[class*="_card"]:has([role="textbox"][class*="_input"]) {
  background: var(--dsw-alias-bg-base, #f8f3ea) !important;
  -webkit-backdrop-filter: none !important;
  backdrop-filter: none !important;
  box-sizing: border-box !important;
  border: none !important;
  position: relative !important;
}
div[class*="_card"]:has([role="textbox"][class*="_input"])::after {
  content: '' !important;
  position: absolute !important;
  inset: 0 !important;
  border: 1px solid rgba(60, 48, 32, 0.32) !important;
  border-radius: inherit !important;
  pointer-events: none !important;
  z-index: 5 !important;
}

/* 2. 输入区本身透明，避免在卡片里出现第二条色带 */
div[class*="_card"]:has([role="textbox"][class*="_input"]) [class*="_input"] {
  background: transparent !important;
  background-image: none !important;
}

/* 3. token 栏：它自己只有 478px 宽（跟着内容走），左右是透明的。
    这里把它拉满会话列宽度，并给自身铺实色 —— 用元素自身的 class，
    不依赖任何标记，避免标记没打上时整块底消失。 */
div[class*="_dock"] {
  width: 100% !important;
  box-sizing: border-box !important;
  background: var(--dsw-alias-bg-base, #f8f3ea) !important;
  -webkit-backdrop-filter: none !important;
  backdrop-filter: none !important;
  box-shadow: none !important;
}

/* 4. 底部那条缝的成因是输入区容器的 padding-bottom（当前 4px）。
    直接把它归零 —— 不写死像素，内边距以后变大也不会再露缝。 */
div[class*="_root"]:has([class*="_dock"]) {
  padding-bottom: 0 !important;
}

/* ===== 右侧栏：不碰壁纸，只压住会话区的文字 =====
   面板是“绝对定位 + 右对齐”渲染在右列（[data-rightbar-col]）里的，宽度超出那一列就会往左
   铺到会话区上方。这里刻意保持**全透明**：任何底色或 backdrop-filter 都会把壁纸一起盖住/糊掉，
   而壁纸（人物）是这套主题的主角。只留一条左边线做分隔。
   真正的遮挡交给下面的 -cover 规则：只在它确实压到会话区时，把会话区的内容软化掉。 */
/* 分隔线挂在右列自己的左边界上，不跟着面板内容滑动。
   动画期间列边界一直在动，线跟着边界走，读起来就是"面板的边缘"；
   如果线挂在内容上，内容因为起跑延迟永远落后于边界，就会出现"内容被裁了、边界上却没有线"。 */
div[data-rightbar-col]::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 1px;
  background: rgba(60, 48, 32, 0.18);
  pointer-events: none;
}

/* 挤压要抢在面板滑入之前跑完，否则看起来像被拖着走。
   这里不写 CSS：过渡时长在“过渡启动那一刻”就捕获了，而面板展开、布局 store 更新、
   列宽变化都挤在同一帧里前后脚发生，样式表里的规则赶不上。由 JS 在插件启动时就写进
   框架的**行内样式**（带 !important），早于任何一次过渡，才真正生效。
   注意 frame 的 grid 过渡也只有 grid-template-columns 这一条，所以不会误伤别的动画。 */

/* 兜底裁剪：万一“面板出现”和“列宽落位”差了半帧，内容也不会跑到会话区上方。
   列宽现在是 0ms 瞬时落位（见 syncFrameTransition），正常情况下这条不起作用。 */
div[class*="_frame"][data-animating] [data-rightbar-col]:has([data-sidebar-right-panel="push"]) {
  overflow: clip !important;
}

/* 右侧栏的进出：瞬时落位 + 内容原地淡入，不做位移动画。
   为什么不再做位移：位移要成立，必须让“列边界”和“内容左边缘”每一帧精确重合，
   而这依赖应用内部的两个动画同起同速；实测不同步，边界就会扫过内容，
   表现正是“图标被截断又出现”。没有移动的边界，截断就不可能发生。
   列宽已由 JS 行内样式压到 0ms（见 syncFrameTransition），这里只管内容的出现方式。 */
@keyframes dsh-rb-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
div[data-sidebar-right-panel] [data-dockkit-host="dock"],
div[data-sidebar-right-panel] [data-dockkit-empty],
div[data-sidebar-right-panel] [data-dockkit-divider] {
  /* 收起方向立即隐藏：列宽也是瞬时的，不留“内容悬在会话区上”的时间 */
  transition: visibility 0s linear 0s !important;
}
div[data-sidebar-right-panel][data-sidebar-right-open] [data-dockkit-host="dock"],
div[data-sidebar-right-panel][data-sidebar-right-open] [data-dockkit-empty],
div[data-sidebar-right-panel][data-sidebar-right-open] [data-dockkit-divider] {
  animation: dsh-rb-fade-in 120ms ease-out both !important;
}

/* 右侧栏真的盖住会话区时，软化会话区的内容。
   filter 作用在内容层上：文字被糊开，壁纸在它背后，完全不受影响。
   强度按“叠上之后读不清底下是什么”来定，不必留可读性。 */
[class*="_centerCol"] {
  transition: filter 140ms ease, opacity 140ms ease;
}
html[data-dsh-rb-cover] [class*="_centerCol"] {
  filter: blur(12px) !important;
  opacity: 0.32 !important;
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

          /* 右侧栏是否真的盖住了会话区。
             分两种，不能同一套判定：
             - fullscreen 模式（窄窗口整窗覆盖）：面板宽度就是 100vw，它一定盖住会话区，
               立刻软掉；这里没有"过渡瞬间误判"的问题，因为整窗覆盖本来就是终态。
             - push 模式（并排挤压）：列宽是过渡着长大的，开头几帧一定比面板窄，
               直接比宽度会误判成"覆盖"→ 会话区先闪一下模糊。所以只认"停稳之后仍然更窄"。
               面板滑入和列宽在 CSS 里已经锁成同一条曲线，正常情况下不会被判成覆盖。 */
          let coverTimer = 0
          const rightbarParts = () => {
            const panel = document.querySelector('[data-sidebar-right-panel][data-sidebar-right-open]')
            if (panel === null) return null
            const col = document.querySelector('[data-rightbar-col]')
            if (col === null) return null

            return { panel, col }
          }
          /* 框架的 grid 过渡压到 0ms（一帧到位）：样式表赶不上过渡启动那一刻（见 CSS 注释），
             行内 !important 最早写、也一定赢。frame 可能被 React 重建，所以每次机会都补一遍。
             0ms 是有意的：没有正在移动的列边界，就不会出现“边界扫过内容”的截断感。 */
          const FRAME_DURATION = '0ms'
          const syncFrameTransition = () => {
            const frame = document.querySelector('[class*="_frame"]')
            if (frame === null) return
            if (frame.style.getPropertyValue('transition-duration') === FRAME_DURATION) return
            frame.style.setProperty('transition-duration', FRAME_DURATION, 'important')
          }
          const overflowedColumn = parts => parts.panel.getBoundingClientRect().width > parts.col.getBoundingClientRect().width + 2
          const dropCover = () => {
            if (coverTimer !== 0) {
              window.clearTimeout(coverTimer)
              coverTimer = 0
            }
            document.documentElement.removeAttribute('data-dsh-rb-cover')
          }
          /* 把会话列的 filter/opacity 过渡临时关掉一拍，让模糊“直接贴上”而不是淡入。
             下一帧再恢复过渡，之后正常的进出（开关侧栏）仍然是渐变。 */
          const snapCenterSoftening = () => {
            const center = document.querySelector('[class*="_centerCol"]')
            if (center === null) return
            center.style.setProperty('transition', 'none', 'important')
            window.requestAnimationFrame(() => {
              window.requestAnimationFrame(() => center.style.removeProperty('transition'))
            })
          }
          const markRightbarCover = (immediate) => {
            const root = document.documentElement
            const parts = rightbarParts()
            if (parts === null) {
              dropCover()

              return
            }

            if (parts.panel.getAttribute('data-sidebar-right-panel') === 'fullscreen') {
              if (coverTimer !== 0) {
                window.clearTimeout(coverTimer)
                coverTimer = 0
              }
              if (!root.hasAttribute('data-dsh-rb-cover')) {
                if (immediate === true) snapCenterSoftening()
                root.setAttribute('data-dsh-rb-cover', '')
              }

              return
            }
            if (!overflowedColumn(parts)) {
              dropCover()

              return
            }
            if (root.hasAttribute('data-dsh-rb-cover')) return
            if (immediate === true) {
              if (coverTimer !== 0) {
                window.clearTimeout(coverTimer)
                coverTimer = 0
              }
              /* 拖窗口/尺寸变化：模糊要“当场”到位，不走 140ms 淡入，
                 否则第一帧仍然是重叠的清晰文字。 */
              snapCenterSoftening()
              root.setAttribute('data-dsh-rb-cover', '')

              return
            }
            if (coverTimer !== 0) return
            /* push 模式下多等一拍：过渡中的窄列不算真的盖住（拖窗口时走 immediate，不等） */
            coverTimer = window.setTimeout(() => {
              coverTimer = 0
              const settled = rightbarParts()
              if (settled !== null && overflowedColumn(settled)) {
                root.setAttribute('data-dsh-rb-cover', '')
              }
            }, 420)
          }

          /* resize 事件早于布局重排，回调里量到的是旧几何；ResizeObserver 的回调在
             布局之后、绘制之前，正好能在同一帧内判定“面板已经压到会话区”，消掉那一帧延迟。 */
          let rbColEl = null
          let rbPanelEl = null
          const rbResizeObserver = new ResizeObserver(() => { markRightbarCover(true) })
          const observeRightbar = () => {
            const col = document.querySelector('[data-rightbar-col]')
            const panel = document.querySelector('[data-sidebar-right-panel]')
            if (col !== rbColEl) {
              if (rbColEl !== null) rbResizeObserver.unobserve(rbColEl)
              rbColEl = col
              if (col !== null) rbResizeObserver.observe(col)
            }
            if (panel !== rbPanelEl) {
              if (rbPanelEl !== null) rbResizeObserver.unobserve(rbPanelEl)
              rbPanelEl = panel
              if (panel !== null) rbResizeObserver.observe(panel)
            }
          }

          // 输入区：DSH 自带 [data-composer-card]；往上找到带 "_root" 的那层
          // （F12 里是 div.GRgSLq_root），标出来供 CSS 铺实色。
          const markComposer = () => {
            /* 所有调用点都跟着对一次右侧栏状态：开关侧栏、resize、切会话都会经过这里。 */
            syncFrameTransition()
            observeRightbar()
            markRightbarCover()
            const card = document.querySelector('[data-composer-card]')
            if (card === null) return

            let node = card.parentElement
            while (node !== null && node !== document.body) {
              const cls = typeof node.className === 'string' ? node.className : ''
              if (cls.includes('_root')) break
              node = node.parentElement
            }

            if (node !== null && node !== document.body &&
                !node.hasAttribute('data-dsh-composer-root')) {
              node.setAttribute('data-dsh-composer-root', '')
            }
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
            /* 拖窗口时不存在“开侧栏那一帧的瞬时误判”，没必要等确认：
               面板一超过列宽就立刻软化，否则会在拖拽过程中先重叠一段。 */
            markRightbarCover(true)
            window.requestAnimationFrame(() => { scrubSurfaces(); markComposer(); markRightbarCover(true) })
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
            let attrAny = false
            for (const record of records) {
              /* 只监听右侧栏的展开属性：它变化时 DOM 结构不一定变，但覆盖状态要立刻跟上 */
              if (record.type === 'attributes') {
                attrAny = true
                continue
              }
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
              markComposer()
              requestScrub()

              return
            }
            if (attrAny) {
              markComposer()

              return
            }
            /* 没有新增节点（只是样式/文本变化）时，才退回低频全量兜底 */
            scheduleTidy()
          })
          observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['data-sidebar-right-open'],
          })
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
            window.clearTimeout(coverTimer)
            rbResizeObserver.disconnect()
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
            document.documentElement.removeAttribute('data-dsh-rb-cover')
            if (typeof slot === 'function') slot()
            if (typeof opacitySlot === 'function') opacitySlot()
          }
        }, 'dsh-ui: chrome')
      },
    }
  },
})
