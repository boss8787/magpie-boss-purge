# probe-local.ps1 — 实机探针：通过 scripts/canary.mjs 验证 3425 -> armor 插件。
param(
  [switch]$Check,
  [string]$Endpoint = "http://127.0.0.1:3425/v1/chat/completions",
  [string]$Model = "boss8787/commandcode-deepseek-deepseek-v4.1-flash",
  [string]$Prompt = "只回复：装甲插件测试成功"
)
$here = $PSScriptRoot
$plugin = Join-Path $here "magpie-plugin"
$stateDir = Join-Path $here "state"
New-Item -ItemType Directory -Force -Path $stateDir | Out-Null

if ($Check) {
  if (Test-Path (Join-Path $here "status-local.ps1")) { & (Join-Path $here "status-local.ps1") }
  if ($LASTEXITCODE) { exit 1 } else { exit 0 }
}
& node (Join-Path $plugin "scripts\canary.mjs") --host local --endpoint $Endpoint --model $Model --prompt $Prompt --out (Join-Path $stateDir "canary.jsonl")
exit $LASTEXITCODE
