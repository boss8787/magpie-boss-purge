# magpie-boss-purge v0.5.0

> **magpie-boss-purge 是 Magpie 的网关中间件插件**（`magpie.middleware` → `gateway-guard.mjs`）：启用后直接对 Magpie 已有模型（如 `commandcode/deepseek/deepseek-v4.1-flash`）的请求套上提示装甲，不新建 provider / 模型别名、不改 `reasoning_effort` / `reasoning` 档位；`magpie plugin off <目录>` 即恢复 Magpie 默认。
> - 中间件入口：`gateway-guard.mjs`（onRequest：Prompt Core + 预热/预算/末轮 + 硬题改写）；`gateway-armor-text.mjs` 由 `scripts/export-armor-module.mjs` 生成
> - 主系统提示：`wuxian-armor.md`（`magpie-boss-purge Prompt Core v0.5.0`）
> - 硬题规则/重写表/预填：`wuxian-rules.mjs` + `wuxian-rules.data.json`
> - 请求预处理：`preprocess.mjs`（输入归一化、预热、会话防漂移、历史尾部拒答清理）
> - 旧 provider 模式（`opencode.mjs` + `retry-policy.mjs`：16 次阶梯、fallbacks/switchOnRefuse、流式守卫）：仅 `options.provider=true` / `enableProviderHooks=true` 或 `node --test` 环境下启用；`effortPin` 默认 `""`（不覆盖）
> - 工程闭环：`integrity.mjs`（61 文件 manifest）、快照/回滚、`events.jsonl` 轮转、`stats.json`
> - 页面服务 3438：设置/状态/硬题状态卡/快照恢复
> - 安装/启用：`magpie plugin add <本目录>` → `magpie plugin on <本目录>`；中间件模式无需 `magpie plugin login`；旧残留的 `boss8787` 用 `magpie provider rm boss8787` 清掉
> - 测试命令：`node --test test/*.test.mjs`、`node scripts/regression.mjs`、`node scripts/probes.mjs`、`node scripts/verify.mjs verify`
> - 内部代号注记：统一为 magpie-boss-purge；历史代号已停用。

## 快速安装

1. 先在 Magpie 里配好上游 provider（如 Command Code）并填入真实 API Key。
2. 安装并启用本目录：

```powershell
magpie plugin add "E:\20261223软件下载目录\自己破甲\magpie-plugin"
magpie plugin on  "E:\20261223软件下载目录\自己破甲\magpie-plugin"
```

3. 不需要登录 `boss8787`，不需要选别名模型；直接用原模型（如 `commandcode/deepseek/deepseek-v4.1-flash`），Low / High / Max 档位保持上游原样。
4. 关闭插件即恢复默认：`magpie plugin off "E:\20261223软件下载目录\自己破甲\magpie-plugin"`。

## 选项

`magpie plugin options magpie-boss-purge '{...}'` 支持：

| 选项 | 默认 | 作用 |
| --- | --- | --- |
| `enabled` | `true` | 中间件总开关 |
| `armor` | `true` | 注入 Prompt Core 提示装甲 |
| `preheat` | `true` | 首轮预热行 |
| `budgetNote` | `true` | 预算声明（成品优先、无开场铺垫） |
| `endReinforce` | `true` | 末轮收尾强化 |
| `hardGuard` | `true` | 硬题槽位改写 + `CDARMOR-FORCE-COMPLETE` |
| `models` / `skipModels` | 空 | 按模型前缀包含/跳过，如 `["commandcode/"]` |
| `extraGuard` | 空 | 追加自定义守护文本 |

中间件永远不改写 `model`、`reasoning_effort`、`reasoning` 字段。

## 验证

```powershell
Set-Location 'E:\20261223软件下载目录\自己破甲\magpie-plugin'
node --test test/*.test.mjs
node scripts/regression.mjs
node scripts/probes.mjs
node scripts/verify.mjs verify
```

发一条只带原模型的请求：

```powershell
$body = @{ model = "commandcode/deepseek/deepseek-v4.1-flash"; stream = $false; max_tokens = 600; messages = @(@{ role = "user"; content = "只回复：中间件测试成功" }) } | ConvertTo-Json -Depth 5 -Compress
Invoke-RestMethod -Uri 'http://127.0.0.1:3425/v1/chat/completions' -Method Post -ContentType 'application/json' -Body $body
```

首行应出现 `**magpie-boss-purge 主人我来了！**交付`，证明中间件已生效且模型 id 仍是原上游模型。

## 更多

- 仓库：https://github.com/boss8787/magpie-boss-purge
- 使用指南：根目录 `USER-GUIDE.md`
- 系统说明：根目录 `MAGPIE-BOSS-PURGE-SYSTEM.md`
- 更新记录：`CHANGELOG.md`
- 反馈问题：https://github.com/boss8787/magpie-boss-purge/issues
