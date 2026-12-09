# 在「完全退出 DSH」后运行：把 C:\Users\<你>\.dsh 变成指向 D:\dsh-home 的目录联接
# 用法：powershell -NoProfile -ExecutionPolicy Bypass -File D:\dsh-plugins\tools\switch-dsh-home.ps1

$ErrorActionPreference = 'Stop'

$old = Join-Path $env:USERPROFILE '.dsh'
$backup = Join-Path $env:USERPROFILE '.dsh.old'
$target = 'D:\dsh-home'

$running = Get-Process -Name 'DeepSeek Harness' -ErrorAction SilentlyContinue
if ($running) {
  Write-Host '检测到 DeepSeek Harness 还在运行，请完全退出后再执行。' -ForegroundColor Yellow
  exit 1
}

if (-not (Test-Path $target)) { throw "目标不存在: $target（请先完成迁移复制）" }
if (Test-Path $backup) { throw "备份已存在: $backup，请先确认并删除" }

Write-Host "1/2 把 $old 改名为 $backup ..."
Rename-Item -LiteralPath $old -NewName '.dsh.old'

Write-Host "2/2 创建联接 $old -> $target ..."
New-Item -ItemType Junction -Path $old -Target $target | Out-Null

Write-Host ''
Write-Host '完成。现在无论 DSH 是否读取 DSH_HOME，写入都会落到 D:\dsh-home。'
Write-Host "确认一切正常后删除 $backup 回收空间："
Write-Host "  Remove-Item '$backup' -Recurse -Force"
