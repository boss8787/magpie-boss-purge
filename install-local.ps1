# install-local.ps1 — Magpie 插件优先安装：加载 armor 插件、备份并切换到 3425 装甲路由、清理旧 3426 自启。
param(
  [switch]$NoRestart,
  [switch]$SkipPluginAdd,
  [string]$ArmorModel = "boss8787/commandcode-deepseek-deepseek-v4.1-flash"
)

$ErrorActionPreference = "Stop"
$here = $PSScriptRoot
$plugin = Join-Path $here "magpie-plugin"
$backupDir = Join-Path $here "backups"
$magpieDir = Join-Path $env:USERPROFILE ".config\magpie"
$gatewayFile = Join-Path $env:LOCALAPPDATA "Claude-3p\configLibrary\00000000-0000-4000-8000-6d6167706965.json"
New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
New-Item -ItemType Directory -Force -Path $magpieDir | Out-Null

function Line($m) { Write-Host $m }
function Backup-First($src, $name) {
  if (-not (Test-Path -LiteralPath $src)) { return }
  $dest = Join-Path $backupDir $name
  if (-not (Test-Path -LiteralPath $dest)) { Copy-Item -LiteralPath $src -Destination $dest -Force }
}
function Write-Utf8NoBom($path, $text) {
  $tmp = "$path.tmp.$PID"
  [System.IO.File]::WriteAllText($tmp, $text, (New-Object System.Text.UTF8Encoding($false)))
  Move-Item -LiteralPath $tmp -Destination $path -Force
}

Line "== 1/7 检查 Magpie 与插件目录 =="
if (-not (Test-Path -LiteralPath (Join-Path $plugin "package.json"))) { Line "[X] 插件目录缺失: $plugin"; exit 3 }
$magpie = Get-Command magpie -ErrorAction SilentlyContinue
if (-not $magpie) { Line "[X] 未找到 magpie CLI，请先安装 Magpie"; exit 3 }
Line "  [OK] magpie: $($magpie.Source)"

Line "== 2/7 备份当前配置 =="
Backup-First (Join-Path $magpieDir "plugins.json") "magpie-plugins.json.current.bak"
Backup-First (Join-Path $magpieDir "plugins.yml") "magpie-plugins.yml.current.bak"
Backup-First (Join-Path $magpieDir "claude-desktop.model") "claude-desktop.model.prearmor.bak"
Backup-First (Join-Path $magpieDir "claude-desktop.tiers.json") "claude-desktop.tiers.prearmor.bak"
if (Test-Path -LiteralPath $gatewayFile) { Backup-First $gatewayFile "gateway-config.original.json" }
Line "  [OK] 备份目录: $backupDir"

Line "== 3/7 校验插件 manifest =="
Push-Location $plugin
try {
  & node scripts/verify.mjs verify | Out-Null
  if ($LASTEXITCODE -ne 0) { Line "[X] manifest 校验失败；请先运行 node scripts/verify.mjs generate"; exit 4 }
} finally { Pop-Location }
Line "  [OK] manifest 校验通过"

Line "== 4/7 安装并启用 Magpie armor 插件 =="
if (-not $SkipPluginAdd) {
  $pluginsFile = Join-Path $magpieDir "plugins.json"
  $added = $false
  try {
    if (Test-Path -LiteralPath $pluginsFile) {
      $pj = Get-Content -LiteralPath $pluginsFile -Raw -Encoding UTF8 | ConvertFrom-Json
      $added = @($pj.plugins | Where-Object { $_.spec -eq $plugin }).Count -gt 0
    }
  } catch { }
  if (-not $added) {
    & magpie plugin add $plugin
    if ($LASTEXITCODE -ne 0) { Line "[!] magpie plugin add 返回 $LASTEXITCODE，继续检查已加载状态" }
  } else {
    Line "  [OK] 插件已在 plugins.json: $plugin"
  }
  try { & magpie plugin on $plugin | Out-Null } catch { }
  try { & magpie plugin on "boss8787" | Out-Null } catch { }
}
$loaded = & magpie plugin list --json 2>$null | Out-String
if ($loaded -match '"provides"\s*:\s*\[[^\]]*"boss8787"' -or $loaded -match 'boss8787') {
  Line "  [OK] Magpie 已加载 armor provider"
} else {
  Line "[!] 未在 magpie plugin list 中看到 armor；请确认 magpie 正在运行且已执行 magpie plugin login armor"
}

Line "== 5/7 恢复 Claude Desktop 网关到 3425 并写入装甲模型 =="
if (Test-Path -LiteralPath $gatewayFile) {
  try {
    $gw = Get-Content -LiteralPath $gatewayFile -Raw -Encoding UTF8 | ConvertFrom-Json
    $gw.inferenceGatewayBaseUrl = "http://127.0.0.1:3425"
    $gw.inferenceProvider = "gateway"
    if ($null -eq $gw.modelDiscoveryEnabled) { $gw | Add-Member -NotePropertyName modelDiscoveryEnabled -NotePropertyValue $true }
    Write-Utf8NoBom $gatewayFile ($gw | ConvertTo-Json -Depth 10)
    Line "  [OK] inferenceGatewayBaseUrl -> http://127.0.0.1:3425"
  } catch { Line "[!] 网关配置写入失败: $($_.Exception.Message)" }
} else {
  Line "[!] 未找到 Claude Desktop 网关配置: $gatewayFile"
}
Write-Utf8NoBom (Join-Path $magpieDir "claude-desktop.model") ($ArmorModel + "`n")
$tiers = @{ opus = $ArmorModel; sonnet = $ArmorModel; haiku = $ArmorModel } | ConvertTo-Json
Write-Utf8NoBom (Join-Path $magpieDir "claude-desktop.tiers.json") ($tiers + "`n")
Line "  [OK] claude-desktop.model / tiers -> $ArmorModel"

Line "== 6/7 清理旧 3426 自启项 =="
try { Remove-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name 'CDArmorSidecar' -ErrorAction SilentlyContinue; Line "  [OK] 已移除 HKCU Run CDArmorSidecar" } catch { }
try { $st = Get-ScheduledTask -TaskName 'CDArmorSidecar' -ErrorAction SilentlyContinue; if ($st) { Unregister-ScheduledTask -TaskName 'CDArmorSidecar' -Confirm:$false -ErrorAction SilentlyContinue; Line "  [OK] 已移除计划任务 CDArmorSidecar" } } catch { }

Line "== 7/7 状态摘要 =="
if (Test-Path (Join-Path $here "status-local.ps1")) { & (Join-Path $here "status-local.ps1") }
Line "`n安装完成。若要恢复默认状态请运行 还原.cmd（restore-local.ps1）。"
if (-not $NoRestart) { Line "提示：重启 Claude Desktop 使网关/模型配置生效。" }
exit 0
