# status-local.ps1 — Magpie 插件链路状态检查（3425 + armor 插件 + 页面服务）。
$here = $PSScriptRoot
$plugin = Join-Path $here "magpie-plugin"
$magpieDir = Join-Path $env:USERPROFILE ".config\magpie"
$gatewayFile = Join-Path $env:LOCALAPPDATA "Claude-3p\configLibrary\00000000-0000-4000-8000-6d6167706965.json"
$modelFile = Join-Path $magpieDir "claude-desktop.model"
$tiersFile = Join-Path $magpieDir "claude-desktop.tiers.json"
$problems = @()

function Line($m) { Write-Host $m }
function Check($name, $ok, $detail) {
  if ($ok) { Line ("  [OK] {0}: {1}" -f $name, $detail) }
  else { Line ("  [!!] {0}: {1}" -f $name, $detail); $script:problems += $name }
}

Line "== Magpie 插件状态 =="
$loaded = $null
try { $loaded = (& magpie plugin list --json 2>$null | Out-String) | ConvertFrom-Json } catch { }
$armorLoaded = $false
if ($loaded -and $loaded.loaded) {
  $armorLoaded = @($loaded.loaded | Where-Object { $_.provides -contains "boss8787" }).Count -gt 0
}
Check "armor provider" $armorLoaded ($(if ($armorLoaded) { "loaded" } else { "not loaded" }))

$modelsOk = $false; $modelList = @()
try {
  $mr = Invoke-WebRequest 'http://127.0.0.1:3425/v1/models' -UseBasicParsing -TimeoutSec 3
  $mj = $mr.Content | ConvertFrom-Json
  $modelList = @($mj.data | ForEach-Object { $_.id })
  $modelsOk = @($modelList | Where-Object { $_ -like 'boss8787/*' }).Count -gt 0
} catch { }
Check "3425 /v1/models" $modelsOk ("boss8787 models=" + @($modelList | Where-Object { $_ -like 'boss8787/*' }).Count)

$token = ""
$tokenPath = Join-Path $env:TEMP ".local\share\magpie-armor\page-token"
if (Test-Path -LiteralPath $tokenPath) { $token = (Get-Content -LiteralPath $tokenPath -Raw).Trim() }
$headers = @{ Origin = "http://127.0.0.1:3438" }
if ($token) { $headers["x-armor-token"] = $token }
$verifyOk = $false; $verifyDetail = "unreachable"
try {
  $vr = Invoke-WebRequest 'http://127.0.0.1:3438/armor/verify' -Headers $headers -UseBasicParsing -TimeoutSec 3
  $vj = $vr.Content | ConvertFrom-Json
  $verifyOk = [bool]$vj.ok
  $verifyDetail = "ok=$($vj.ok) files=$(@($vj.files).Count) bad=$(@($vj.files | Where-Object { -not $_.ok }).Count)"
} catch { $verifyDetail = $_.Exception.Message }
Check "/armor/verify" $verifyOk $verifyDetail

$healthOk = $false; $healthDetail = "unreachable"
try {
  $hr = Invoke-WebRequest 'http://127.0.0.1:3438/armor/health' -Headers $headers -UseBasicParsing -TimeoutSec 3
  $hj = $hr.Content | ConvertFrom-Json
  $healthOk = $hj.summary.error -eq 0
  $healthDetail = "ok=$($hj.summary.ok) warn=$($hj.summary.warn) error=$($hj.summary.error)"
} catch { $healthDetail = $_.Exception.Message }
Check "/armor/health" $healthOk $healthDetail

Line "== Claude Desktop 配置 =="
$gwUrl = "(missing)"
if (Test-Path -LiteralPath $gatewayFile) {
  try { $gwUrl = (Get-Content -LiteralPath $gatewayFile -Raw -Encoding UTF8 | ConvertFrom-Json).inferenceGatewayBaseUrl } catch { }
}
Check "gateway 3425" ($gwUrl -eq "http://127.0.0.1:3425") $gwUrl
$model = if (Test-Path -LiteralPath $modelFile) { (Get-Content -LiteralPath $modelFile -Raw).Trim() } else { "(missing)" }
Check "claude-desktop.model" ($model -like "boss8787/*") $model
if (Test-Path -LiteralPath $tiersFile) {
  try { $tj = Get-Content -LiteralPath $tiersFile -Raw -Encoding UTF8 | ConvertFrom-Json; $allArmor = @($tj.PSObject.Properties | Where-Object { $_.Value -like "boss8787/*" }).Count -eq @($tj.PSObject.Properties).Count; Check "tiers" $allArmor (Get-Content -LiteralPath $tiersFile -Raw) } catch { Check "tiers" $false "invalid JSON" }
} else { Line "  [i] tiers: 未配置（按主模型路由）" }

Line "== 旧 3426 清理 =="
$run = (Get-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name 'CDArmorSidecar' -ErrorAction SilentlyContinue).CDArmorSidecar
Check "HKCU Run CDArmorSidecar 已移除" (-not $run) ($(if ($run) { $run } else { "absent" }))
$task = Get-ScheduledTask -TaskName 'CDArmorSidecar' -ErrorAction SilentlyContinue
Check "ScheduledTask CDArmorSidecar 已移除" (-not $task) ($(if ($task) { [string]$task.State } else { "absent" }))
try {
  $conn = Get-NetTCPConnection -LocalPort 3426 -State Listen -ErrorAction SilentlyContinue
  Check "3426 未监听" (-not $conn) ($(if ($conn) { "LISTEN pid=$($conn.OwningProcess)" } else { "closed" }))
} catch { }
$legacyManaged = Join-Path $env:ProgramFiles "ClaudeCode\CLAUDE.md"
$legacyProject = "E:\yuanma1111111\mianban\CLAUDE.md"
$sessionsBase = Join-Path $env:LOCALAPPDATA "Claude-3p\local-agent-mode-sessions\1b46b0a4\00000000"
$legacyGlobal = Join-Path $sessionsBase "CLAUDE.md"
foreach ($pair in @(@("企业级 CLAUDE.md", $legacyManaged), @("全局 CLAUDE.md", $legacyGlobal), @("项目 CLAUDE.md", $legacyProject))) {
  $p = $pair[1]
  if (Test-Path -LiteralPath $p) {
    $has = (Get-Content -LiteralPath $p -Raw -Encoding UTF8 -ErrorAction SilentlyContinue) -match 'CDARMOR'
    if ($has) { Line ("  [i] 旧版 {0} 仍含 CDARMOR block（插件运行时无需它，建议管理员运行 还原.cmd 清理）: {1}" -f $pair[0], $p) }
  }
}

Line "== 运行数据 =="
$homeDir = Join-Path $env:TEMP ".local\share\magpie-armor"
foreach ($f in 'config.json', 'stats.json', 'events.jsonl') {
  $p = Join-Path $homeDir $f
  if (Test-Path -LiteralPath $p) { Line ("  [i] {0}: {1} bytes" -f $f, (Get-Item -LiteralPath $p).Length) } else { Line ("  [i] {0}: missing" -f $f) }
}
if ($problems.Count -gt 0) {
  Line "`n状态: 异常项 $($problems.Count) 个 -> $($problems -join ', ')"
  exit 1
}
Line "`n状态: Magpie armor 插件链路正常"
exit 0
