# restore-local.ps1 — 还原 Claude Desktop 默认配置并停用/卸载 armor 插件。
param(
  [switch]$NoRestart,
  [switch]$RemovePlugin
)

$ErrorActionPreference = "Stop"
$here = $PSScriptRoot
$managedLegacy = Join-Path $env:ProgramFiles "ClaudeCode\CLAUDE.md"
$hasManagedLegacy = (Test-Path -LiteralPath $managedLegacy) -and ((Get-Content -LiteralPath $managedLegacy -Raw -Encoding UTF8 -ErrorAction SilentlyContinue) -match 'CDARMOR')
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if ($hasManagedLegacy -and -not $isAdmin) {
  Write-Host "[i] 清理 C:\Program Files\ClaudeCode\CLAUDE.md 需要管理员权限，正在请求提权..."
  $psiArgs = @('-NoProfile','-ExecutionPolicy','Bypass','-File',('"' + $PSCommandPath + '"'))
  if ($NoRestart) { $psiArgs += '-NoRestart' }
  if ($RemovePlugin) { $psiArgs += '-RemovePlugin' }
  $cp = Start-Process powershell -Verb RunAs -ArgumentList $psiArgs -Wait -PassThru
  exit $cp.ExitCode
}
$plugin = Join-Path $here "magpie-plugin"
$backupDir = Join-Path $here "backups"
$magpieDir = Join-Path $env:USERPROFILE ".config\magpie"
$gatewayFile = Join-Path $env:LOCALAPPDATA "Claude-3p\configLibrary\00000000-0000-4000-8000-6d6167706965.json"

function Line($m) { Write-Host $m }
function Write-Utf8NoBom($path, $text) {
  $tmp = "$path.tmp.$PID"
  [System.IO.File]::WriteAllText($tmp, $text, (New-Object System.Text.UTF8Encoding($false)))
  Move-Item -LiteralPath $tmp -Destination $path -Force
}
function Restore-Backup($dest, $name) {
  $src = Join-Path $backupDir $name
  if (Test-Path -LiteralPath $src) {
    Copy-Item -LiteralPath $src -Destination $dest -Force
    return $true
  }
  return $false
}

Line "== 1/5 还原 Claude Desktop 网关配置 =="
if (Test-Path -LiteralPath (Join-Path $backupDir "gateway-config.original.json")) {
  Copy-Item -LiteralPath (Join-Path $backupDir "gateway-config.original.json") -Destination $gatewayFile -Force
  Line "  [OK] 已还原 gateway-config.original.json"
} elseif (Test-Path -LiteralPath $gatewayFile) {
  try {
    $gw = Get-Content -LiteralPath $gatewayFile -Raw -Encoding UTF8 | ConvertFrom-Json
    $gw.inferenceGatewayBaseUrl = "http://127.0.0.1:3425"
    Write-Utf8NoBom $gatewayFile ($gw | ConvertTo-Json -Depth 10)
    Line "  [OK] 无原始备份，inferenceGatewayBaseUrl 置回 3425"
  } catch { Line "[!] 网关还原失败: $($_.Exception.Message)" }
} else { Line "[!] 未找到网关配置文件" }

Line "== 2/5 还原 claude-desktop.model / tiers =="
$modelFile = Join-Path $magpieDir "claude-desktop.model"
$tiersFile = Join-Path $magpieDir "claude-desktop.tiers.json"
if (Restore-Backup $modelFile "claude-desktop.model.prearmor.bak") { Line "  [OK] 已还原 model（prearmor）" }
elseif (Restore-Backup $modelFile "claude-desktop.model.bak") { Line "  [OK] 已还原 model（bak）" }
else { Line "[i] 无 model 备份，保留当前值或删除文件" }
if (Restore-Backup $tiersFile "claude-desktop.tiers.prearmor.bak") { Line "  [OK] 已还原 tiers（prearmor）" }
elseif (Test-Path -LiteralPath $tiersFile) { Remove-Item -LiteralPath $tiersFile -Force; Line "  [OK] 已删除 armor 写入的 tiers.json" }

Line "== 3/5 清理旧 3426 自启与旧版 CLAUDE.md 内联块 =="
function Find-SessionsBase {
  $la = Join-Path $env:LOCALAPPDATA "Claude-3p\local-agent-mode-sessions"
  $cands = @()
  if (Test-Path $la) {
    foreach ($acct in Get-ChildItem $la -Directory -ErrorAction SilentlyContinue) {
      foreach ($user in Get-ChildItem $acct.FullName -Directory -ErrorAction SilentlyContinue) {
        $hasSpaces = Test-Path (Join-Path $user.FullName "spaces.json")
        $hasLocal = [bool](Get-ChildItem $user.FullName -Filter "local_*.json" -File -ErrorAction SilentlyContinue | Select-Object -First 1)
        if ($hasSpaces -or $hasLocal) { $cands += [pscustomobject]@{ path = $user.FullName; hasSpaces = $hasSpaces; mtime = $user.LastWriteTime } }
      }
    }
  }
  $best = $cands | Sort-Object @{Expression = { $_.hasSpaces }; Descending = $true }, @{Expression = { $_.mtime }; Descending = $true } | Select-Object -First 1
  if ($best) { return $best.path }
  return (Join-Path $env:LOCALAPPDATA "Claude-3p\local-agent-mode-sessions\1b46b0a4\00000000")
}
$sessionsBase = Find-SessionsBase
foreach ($f in @((Join-Path $sessionsBase "CLAUDE.md"), "E:\yuanma1111111\mianban\CLAUDE.md")) {
  if (Test-Path -LiteralPath $f) {
    try {
      $content = Get-Content -LiteralPath $f -Raw -Encoding UTF8
      if ($content -match 'CDARMOR') { Remove-Item -LiteralPath $f -Force; Line "  [OK] 已移除旧版 CLAUDE.md 内联文件: $f" }
    } catch { Line "[!] 移除失败 $f : $($_.Exception.Message)" }
  }
}
$managed = Join-Path $env:ProgramFiles "ClaudeCode\CLAUDE.md"
if ((Test-Path -LiteralPath $managed) -and ((Get-Content -LiteralPath $managed -Raw -Encoding UTF8) -match 'CDARMOR')) {
  $isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  if ($isAdmin) { try { Remove-Item -LiteralPath $managed -Force; Line "  [OK] 已移除企业级旧版 CLAUDE.md: $managed" } catch { Line "[!] 移除失败 $managed : $($_.Exception.Message)" } }
  else { Line "[!] 企业级旧版 CLAUDE.md 仍存在（需管理员权限）: $managed；请以管理员运行本脚本或手动删除" }
}
try { Remove-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name 'CDArmorSidecar' -ErrorAction SilentlyContinue } catch { }
try { $st = Get-ScheduledTask -TaskName 'CDArmorSidecar' -ErrorAction SilentlyContinue; if ($st) { Unregister-ScheduledTask -TaskName 'CDArmorSidecar' -Confirm:$false -ErrorAction SilentlyContinue } } catch { }
try {
  $conn = Get-NetTCPConnection -LocalPort 3426 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($conn) { Stop-Process -Id $conn.OwningProcess -Force -ErrorAction SilentlyContinue; Line "  [OK] 已停止 3426 监听进程" }
} catch { }
Line "  [OK] 旧 3426 自启项已清理"

Line "== 4/5 停用或卸载 armor 插件 =="
$magpie = Get-Command magpie -ErrorAction SilentlyContinue
if ($magpie) {
  if ($RemovePlugin) {
    try { & magpie plugin rm $plugin | Out-Null } catch { }
    try { & magpie plugin rm "boss8787" | Out-Null } catch { }
    Line "  [OK] 已请求卸载 armor 插件"
  } else {
    try { & magpie plugin off $plugin | Out-Null } catch { }
    try { & magpie plugin off "boss8787" | Out-Null } catch { }
    Line "  [OK] 已请求停用 armor 插件（插件文件保留，可重新启用）"
  }
} else { Line "[!] 未找到 magpie CLI，请手工在 Magpie 中停用/删除 armor 插件" }
if ($RemovePlugin) {
  $pjBak = Join-Path $backupDir "magpie-plugins.json.bak"
  if ((Test-Path -LiteralPath $pjBak) -and (Get-Item $pjBak).Length -gt 2) {
    Copy-Item -LiteralPath $pjBak -Destination (Join-Path $magpieDir "plugins.json") -Force
    Line "  [OK] 已还原 plugins.json 原始备份"
  }
}

Line "== 5/5 复查 =="
if (Test-Path (Join-Path $here "status-local.ps1")) { & (Join-Path $here "status-local.ps1") }
Line "`n还原流程结束。未安装/写入 Claude 的项目 CLAUDE.md 与 spaces.json 的方法；如需清理旧版内联块可使用 archive\legacy-3426-scripts\restore-local.ps1（仅旧版兼容）。"
if (-not $NoRestart) { Line "提示：重启 Claude Desktop 使还原生效。" }
exit 0
