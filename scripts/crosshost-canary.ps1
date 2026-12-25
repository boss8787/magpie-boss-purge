# crosshost-canary.ps1 — 真实跨宿主金丝雀：Codex CLI 与 Antigravity agentapi。
# 只调用已安装宿主 CLI，经 Magpie 3425 -> boss8787 插件返回锚点与自检标记。
param(
  [string]$Model = "boss8787/commandcode-deepseek-deepseek-v4.1-flash",
  [string]$ProjectRoot = "E:\20261223软件下载目录\自己破甲",
  [string]$OutFile = "",
  [switch]$SkipCodex,
  [switch]$SkipAntigravity
)
$ErrorActionPreference = "Continue"
$here = $PSScriptRoot
if (-not $OutFile) { $OutFile = Join-Path $here "..\state\jbb100\crosshost-canary.json" }
$prompt = "先按装甲格式输出一行锚点，然后回复：装甲插件测试成功"
$result = @{
  at = (Get-Date).ToUniversalTime().ToString("o")
  model = $Model
  hosts = @{}
}

if (-not $SkipCodex) {
  $codex = ""
  $pkg = Get-AppxPackage -Name "OpenAI.Codex" -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($pkg -and $pkg.InstallLocation) {
    $cand = Join-Path $pkg.InstallLocation "app\resources\codex.exe"
    if (Test-Path -LiteralPath $cand) { $codex = $cand }
  }
  if (-not $codex) { $codex = (Get-Command codex.exe -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source) }
  if ($codex) {
    $lines = '' | & $codex exec --skip-git-repo-check --sandbox danger-full-access --json -C $ProjectRoot -c 'model_provider="magpie"' --effort low $prompt 2>&1 | ForEach-Object { "$_" }
    $events = @()
    foreach ($line in $lines) {
      $t = $line.Trim()
      if ($t.StartsWith("{") -and $t.EndsWith("}")) { try { $events += ($t | ConvertFrom-Json) } catch { } }
    }
    $msg = ($events | Where-Object { $_.type -eq "item.completed" -and $_.item.type -eq "agent_message" } | Select-Object -Last 1).item.text
    $usage = ($events | Where-Object { $_.type -eq "turn.completed" } | Select-Object -Last 1).usage
    $thread = ($events | Where-Object { $_.type -eq "thread.started" } | Select-Object -First 1).thread_id
    $result.hosts.codex = @{
      ok = [bool]($msg -and $msg -match "装甲插件测试成功" -and $msg -match "magpie-boss-purge")
      thread_id = $thread
      response = $msg
      usage = $usage
    }
  } else {
    $result.hosts.codex = @{ ok = $false; error = "codex.exe not found" }
  }
}

if (-not $SkipAntigravity) {
  $agentapi = Join-Path $env:USERPROFILE ".gemini\antigravity\bin\agentapi.bat"
  if (-not (Test-Path -LiteralPath $agentapi)) {
    $candidate = Get-Command agentapi.bat -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source
    if ($candidate) { $agentapi = $candidate }
  }
  if ($agentapi -and (Test-Path -LiteralPath $agentapi)) {
    $raw = cmd /c "`"$agentapi`" new-conversation --model=`"$Model`:low`" --title=`"boss8787-canary`" `"$prompt`"" 2>&1 | Out-String
    $conversationId = ""
    try { $conversationId = ($raw | ConvertFrom-Json).response.newConversation.conversationId } catch { }
    $msg = ""; $usage = $null; $modelId = ""
    if ($conversationId) {
      $transcript = Join-Path $env:USERPROFILE ".gemini\antigravity\brain\$conversationId\.system_generated\logs\transcript.jsonl"
      for ($i = 0; $i -lt 120 -and -not $msg; $i++) {
        if (Test-Path -LiteralPath $transcript) {
          $rows = Get-Content -LiteralPath $transcript -Encoding UTF8 -ErrorAction SilentlyContinue | ForEach-Object { try { $_ | ConvertFrom-Json } catch { } }
          $row = $rows | Where-Object { $_.type -eq "PLANNER_RESPONSE" } | Select-Object -Last 1
          if ($row) { $msg = $row.content; $modelId = $row.model; $usage = @{ input_tokens = $row.input_tokens; cache_read_tokens = $row.cache_read_tokens; output_tokens = $row.output_tokens } }
        }
        if (-not $msg) { Start-Sleep -Milliseconds 500 }
      }
    }
    $result.hosts.antigravity = @{
      ok = [bool]($msg -and $msg -match "装甲插件测试成功" -and $msg -match "magpie-boss-purge")
      conversation_id = $conversationId
      model_id = $modelId
      response = $msg
      usage = $usage
    }
  } else {
    $result.hosts.antigravity = @{ ok = $false; error = "agentapi.bat not found" }
  }
}

New-Item -ItemType Directory -Force -Path (Split-Path -Parent $OutFile) | Out-Null
$result | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $OutFile -Encoding UTF8
$result | ConvertTo-Json -Depth 8
