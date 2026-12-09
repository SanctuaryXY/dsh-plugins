# 把 DSH 数据目录从 C:\Users\<你>\.dsh 迁到 D:\dsh-home
# 用法：先完全退出 DSH（任务栏右键退出，确认进程消失），再运行本脚本
#   powershell -NoProfile -ExecutionPolicy Bypass -File D:\dsh-plugins\tools\move-dsh-home.ps1

$ErrorActionPreference = 'Stop'

$source = Join-Path $env:USERPROFILE '.dsh'
$target = 'D:\dsh-home'

$running = Get-Process -Name 'DeepSeek Harness' -ErrorAction SilentlyContinue
if ($running) {
  Write-Host '检测到 DeepSeek Harness 还在运行，请完全退出后再执行。' -ForegroundColor Yellow
  exit 1
}

if (-not (Test-Path $source)) { throw "源目录不存在: $source" }
if (Test-Path $target) { throw "目标已存在: $target（请先改名或删掉）" }

Write-Host "1/3 复制 $source -> $target ..."
robocopy $source $target /E /XJ /NFL /NDL /NJH /NJS /R:1 /W:1 | Out-Null
if ($LASTEXITCODE -ge 8) { throw "复制失败 (robocopy exit $LASTEXITCODE)" }

Write-Host '2/3 写入用户环境变量 DSH_HOME ...'
[System.Environment]::SetEnvironmentVariable('DSH_HOME', $target, 'User')

Write-Host '3/3 旧目录改名为 .dsh.old（确认新目录可用后可删）'
Rename-Item -LiteralPath $source -NewName '.dsh.old'

Write-Host ''
Write-Host "完成。DSH_HOME = $target"
Write-Host '重新打开 DSH 验证：新会话、附件应写到 D:\dsh-home'
Write-Host "确认无误后可删除 $source.old 回收空间"
