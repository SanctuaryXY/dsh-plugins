# 小克主题 + 方角纯净 UI（DSH 插件包）

把两套东西打包成一个 DSH 插件：

1. **小克主题**（13 套 Claude 娘配色 + 插画，移植自 [bananaeat/xiaoke-look](https://github.com/bananaeat/xiaoke-look)）
2. **方角纯净 UI**：全局去圆角、工作区字号可调、整窗双层壁纸、标题栏磨砂、输入框主题色、桌面版折叠按钮

合并成一个包之后，DSH 升级时只需要重新安装这一个包，不会出现“主题插件和 UI 插件分别失配”。

## 目录结构

```
xiaoke-clean/
├── package.json        # 插件清单（name / dsh.client）
├── index.js            # 宿主入口（转出 xiaoke-host 的 apply）
├── xiaoke-host.js      # 宿主：状态文件、/xiaoke 命令、/xiaoke-look/api 路由
├── client.js           # 浏览器：主题注册 + 插画层 + UI 改造
├── lib/                # 主题元数据、时段算法、状态存储
├── scenes/*.svg        # 13 张插画
├── locale/             # 文案
├── icon.svg
├── LICENSE / NOTICE    # 代码 MIT；插画仅限非商业
└── README.md
```

## 安装

1. 把整个目录放到任意位置，例如 `~/.dsh/plugins/xiaoke-clean`
2. 在目标 profile 目录（`~/.dsh/profiles/web` 或 `~/.dsh/profiles/desktop`）执行：

```bash
pnpm add file:<插件目录绝对路径>
```

3. 在该 profile 的 `cordis.patch.yml` 末尾加：

```yaml
- insert:
    - id: xiaoke-clean
      name: '@local/xiaoke-clean'
```

4. 重启 DSH（浏览器刷新页面即可；桌面版需完全退出后重开）

## 使用

- **设置 → 通用 → 小克主题**：选主题、调插画遮罩
- **设置 → 通用 → 工作区字号**：左侧列表字号（11–24px）
- 命令：`/xiaoke night`、`/xiaoke 樱花`、`/xiaoke list`、`/xiaoke auto`、`/xiaoke off`、`/xiaoke 透明 20`

## 兼容性

- 针对 DSH `0.2.2-rc.x` 编写；用到的接口只有 `commands`、`webServer`、`slots`、`locale`、`theme` 这几个公开服务
- 主题是第三方注册的，DSH 不会把它记成“外观偏好”，启动时会先闪一下默认主题再套用，属于已知行为

## 性能说明

- 壁纸状态每 4 秒轮询一次，只有 look 变化时才重画
- 表面整理（清底色 / 磨砂 / 输入框）改为 MutationObserver 防抖触发，不再定时全量扫描 DOM

## 授权

- 代码：MIT
- 插画与场景图形：仅限非商业使用（见 `NOTICE`）
- 角色设定来自 ZipZipPipe 的同人设定，与 Anthropic 无关
