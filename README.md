# DSH 插件：小克主题 + 方角 UI

两个本地 DSH 插件，配合使用：

| 目录 | 包名 | 作用 |
|---|---|---|
| `plugins/xiaoke-clean` | `@local/xiaoke-clean` | 小克主题：13 套配色 + 插画 + `/xiaoke` 命令 |
| `plugins/dsh-ui` | `@local/dsh-ui` | 方角、工作区字号、整窗壁纸、标题栏磨砂、输入框主题色、壁纸透明度、桌面版折叠按钮 |

## 安装（新机器）

1. 克隆仓库到任意位置（仓库是 private，需要先在 GitHub 上把该账号加为 collaborator，或用有权限的 SSH key）：

```powershell
git clone git@github.com:SanctuaryXY/dsh-plugins.git D:\dsh-plugins
cd D:\dsh-plugins
```

2. 运行安装脚本：

```powershell
pwsh -File .\install.ps1
```

脚本会：
- 对 `~/.dsh/profiles/web` 与 `~/.dsh/profiles/desktop`（存在哪个装哪个）
- 用 `pnpm add link:<仓库路径>/plugins/xxx` 建立**软链接**（改代码不用重装）
- 在 profile 的 `cordis.patch.yml` 末尾幂等追加两个 `insert` 条目

3. 重启 DSH：桌面版完全退出重开，浏览器刷新页面

## 同步更新

这个仓库就是插件源码本体，profile 里是指向它的软链接：

```powershell
# 本机改完
git add -A
git commit -m "调整壁纸透明度默认值"
git push

# 另一台
git pull
# 重启 DSH 即可（无需重装）
```

## 设置项

- 设置 → 通用 → **小克主题**（主题、插画遮罩）
- 设置 → 通用 → **工作区字号**（11–24px）
- 设置 → 通用 → **壁纸透明度**（0–100%）

## 命令

`/xiaoke night`、`/xiaoke 樱花`、`/xiaoke list`、`/xiaoke auto`、`/xiaoke off`、`/xiaoke 透明 20`

## 两台机器协作

改同一个文件容易冲突，约定：

- **UI / 壁纸相关（`plugins/dsh-ui`）只在一边改**，另一边只改版本号、文档、其他插件
- 任何一边动手前先 `git pull --ff-only`，改完立刻推

仓库自带一个提交前检查（`.githooks/pre-commit`）：落后远端只警告，**与远端分叉则阻止提交**。钩子不会随克隆自动生效，每台机器装一次：

```bash
git config core.hooksPath .githooks
```

## 授权提醒

- 代码 MIT
- `xiaoke-clean/images` 插画为非商业同人作品（见该目录 `NOTICE`），**公开仓库前请确认符合原作者要求**；商用请勿直接发布

## 已知限制

- 壁纸与磨砂依赖 DSH 的布局类名（`_centerCol` / `_sidebarCol` 等），DSH 大版本升级后可能需要跟着改
- 主题是第三方注册的，启动时会先闪一下默认主题再套用
