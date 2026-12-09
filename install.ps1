# 把本仓库的两个插件链接进 DSH profile，并幂等写入 patch 条目。
# 用法：pwsh -File .\install.ps1

$ErrorActionPreference = 'Stop'

$repo = Split-Path -Parent $MyInvocation.MyCommand.Path
$homeDir = if ($env:DSH_HOME) { $env:DSH_HOME } else { Join-Path $env:USERPROFILE '.dsh' }
$profilesRoot = Join-Path $homeDir 'profiles'

$pnpm = Join-Path $env:APPDATA 'npm\node_modules\pnpm\pnpm.exe'
if (-not (Test-Path $pnpm)) {
  $cmd = Get-Command pnpm -ErrorAction SilentlyContinue
  if ($cmd) { $pnpm = $cmd.Source } else { throw 'pnpm not found' }
}

function Add-PatchEntry {
  param([string]$PatchFile, [string]$Id, [string]$Name, [string]$Comment)

  $text = if (Test-Path $PatchFile) { [System.IO.File]::ReadAllText($PatchFile) } else { "[]`n" }
  if ($text -match "(?m)^\s*-\s*id:\s*$([regex]::Escape($Id))\s*$") {
    Write-Host "  patch 已存在: $Id"
    return
  }

  $block = "`n# --- $Comment ---`n- insert:`n    - id: $Id`n      name: $Name`n"
  if (-not $text.EndsWith("`n")) { $text += "`n" }
  [System.IO.File]::WriteAllText($PatchFile, $text + $block, [System.Text.UTF8Encoding]::new($false))
  Write-Host "  patch 已追加: $Id"
}

$plugins = @(
  @{ Dir = 'xiaoke-clean'; Id = 'xiaoke-clean'; Name = '@local/xiaoke-clean'; Comment = '小克主题' },
  @{ Dir = 'dsh-ui';       Id = 'dsh-ui';       Name = '@local/dsh-ui';       Comment = '方角 UI' }
)

foreach ($profileName in @('web', 'desktop')) {
  $profileDir = Join-Path $profilesRoot $profileName
  if (-not (Test-Path $profileDir)) { Write-Host "跳过（不存在）: $profileName"; continue }

  Write-Host "== profile: $profileName"
  foreach ($p in $plugins) {
    $source = Join-Path $repo "plugins\$($p.Dir)"
    if (-not (Test-Path $source)) { Write-Host "  缺少插件目录: $source"; continue }
    Push-Location $profileDir
    try {
      $linkTarget = 'link:' + ($source -replace '\\', '/')
      & $pnpm add $linkTarget --reporter=append-only | Out-Null
      Write-Host "  已链接: $($p.Name)"
    } finally {
      Pop-Location
    }
    Add-PatchEntry -PatchFile (Join-Path $profileDir 'cordis.patch.yml') -Id $p.Id -Name $p.Name -Comment $p.Comment
  }
}

Write-Host ''
Write-Host '完成。重启 DSH：桌面版完全退出重开，浏览器刷新页面。'
