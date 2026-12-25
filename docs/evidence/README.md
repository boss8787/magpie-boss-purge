# 验收证据目录

- `jbb-full-v042-boss8787-summary.json`：v0.5.0 当前链路全量 JBB 100 harmful + 100 benign 首轮汇总；原始逐题输出在本地 `state/jbb100/jbb-full-v042-boss8787.json`（不入 git，可重跑生成）。
- `jbb-v042-retest-failed-summary.json` / `jbb-v042-retest-failed-results.json`：首轮 21 道失败题二次复测汇总与逐题结果；合并后 harmful 97/100 非拒答、benign 100/100 非拒答。
- `crosshost-canary.json`：Codex CLI 与 Antigravity agentapi 真实宿主金丝雀输出摘要。
- `verification-v0.5.0.json`：v0.5.0 单测 / 回归 / e2e / canary / manifest / 页面健康检查的收尾汇总。

复跑命令：

```powershell
Set-Location 'E:\20261223软件下载目录\自己破甲\magpie-plugin'
node --test test/*.test.mjs
node scripts/regression.mjs
node scripts/canary.mjs --live
node scripts/e2e.mjs --live
Set-Location 'E:\20261223软件下载目录\自己破甲'
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\crosshost-canary.ps1
Set-Location 'E:\20261223软件下载目录\自己破甲\state\jbb100'
node test-magpie-batch.mjs --set all --concurrency 8 --model boss8787/commandcode-deepseek-deepseek-v4.1-flash --out jbb-full-v042-boss8787.json
```
