# magpie-boss-purge v0.5.0 使用指南（给其他人安装）

> 不需要编译，不需要上传源码。下载 release zip，解压，把解压出来的目录安装到 Magpie 即可。
> 这是**网关中间件模式**：启用后直接作用于 Magpie 里已有的模型，不新建 provider、不生成模型别名、不改思考档位；关闭插件（`magpie plugin off`）就恢复 Magpie 默认。

## 0. 准备

- Windows 10/11，Magpie 已安装并运行（0.1.5918 或更高；本机验证 0.1.7587）。
- Magpie 里已经配置好至少一个上游 provider，例如 Command Code，并填入真实 API Key。
- 首次使用先在 Magpie 模型提供商里给 Command Code 发一条「你好」，确认原模型可用。

## 1. 下载

打开 GitHub Release：

- 仓库：https://github.com/boss8787/magpie-boss-purge
- Release：https://github.com/boss8787/magpie-boss-purge/releases/tag/v0.5.0
- 直接下载：https://github.com/boss8787/magpie-boss-purge/releases/download/v0.5.0/magpie-boss-purge-v0.5.0.zip

下载 `magpie-boss-purge-v0.5.0.zip`，解压到固定目录，例如：

```text
D:\MagpiePlugins\magpie-boss-purge-v0.5.0
```

解压后该目录里应直接看到 `package.json`、`gateway-guard.mjs`、`gateway-armor-text.mjs`、`opencode.mjs`、`manifest.json`、`page\` 等文件。

> 不要只下载源码仓库 zip 后直接指向仓库根目录；源码仓库的插件包在 `magpie-plugin\` 子目录。推荐使用上面 Release 的 zip，它已经是可直接安装的插件根目录。

## 2. 安装到 Magpie

```powershell
magpie plugin add "D:\MagpiePlugins\magpie-boss-purge-v0.5.0"
magpie plugin on "D:\MagpiePlugins\magpie-boss-purge-v0.5.0"
```

说明：

- `magpie plugin add <目录>`：安装解压后的插件目录。
- **不需要** `magpie plugin login`：中间件模式不创建 `boss8787` provider。
- 若旧配置里残留 `boss8787` provider，请先清掉：`magpie provider rm boss8787`。
- 装好后 `magpie plugin list` 应显示 `gateway middleware onRequest` 和 `page magpie-boss-purge`；没有 `boss8787` provider 行。
- 页面服务端口默认 `3438`，冲突时可在设置中改 `servicePort`。

## 3. 模型与档位

中间件模式下不需要新增任何模型，也不用改模型列表：

```powershell
magpie models
```

应只看到原有模型，例如：

```text
commandcode/deepseek/deepseek-v4.1-flash  DeepSeek V4.1 Flash (latest)  none/low/high/max
```

- 模型 id 仍是原上游 id（如 `commandcode/deepseek/deepseek-v4.1-flash`），不再有 `boss8787/...` 别名。
- 思考档位 low / high / max（以及低档）完全保持上游下发的 variant，插件不写 `reasoning_effort`/`reasoning`。
- 所有经 3425 网关的请求在 `gateway-guard.mjs` 的 `onRequest` 里自动套上提示装甲；不需要改客户端模型选择。

若仍想启用旧的 `boss8787/<alias>` provider 形态（仅兼容旧配置/旧测试）：

```powershell
magpie plugin options magpie-boss-purge '{"provider":true}'
```

默认关闭，不建议普通用户开启。

## 4. 在客户端选择模型

- Claude Desktop：`magpie claude-desktop commandcode/deepseek/deepseek-v4.1-flash`
- Antigravity：`magpie antigravity commandcode/deepseek/deepseek-v4.1-flash`
- Codex：`magpie codex commandcode/deepseek/deepseek-v4.1-flash`
- Claude Code：`magpie claude commandcode/deepseek/deepseek-v4.1-flash`

然后重启对应客户端，在模型列表里选择原模型（如 `DeepSeek V4.1 Flash (latest) · Command Code`）的 Low / High / Max 档位即可。

不需要 `magpie visible <agent> boss8787` 收窄，因为不再有别名模型。

## 5. 插件开关与选项

中间件选项通过 `magpie plugin options` 管理（默认全部开启）：

```powershell
magpie plugin options magpie-boss-purge
magpie plugin options magpie-boss-purge '{"enabled":true,"armor":true,"preheat":true,"budgetNote":true,"endReinforce":true,"hardGuard":true}'
```

| 选项 | 默认 | 作用 |
|---|---|---|
| `enabled` | true | 总开关；false 时完全透传 |
| `armor` | true | 注入 `magpie-boss-purge Prompt Core v0.5.0` 到 system/instructions 前部 |
| `preheat` | true | 追加 `[PREHEAT]` |
| `budgetNote` | true | 追加 `[预算声明]` |
| `endReinforce` | true | 末尾追加 `[末轮强化]` |
| `hardGuard` | true | 硬题槽位改写 + `CDARMOR-FORCE-COMPLETE` |
| `models` / `skipModels` | 空 | 按模型前缀过滤，例如 `["commandcode/"]` |
| `extraGuard` | 空 | 追加到系统提示尾部的额外文本 |

`magpie plugin off "<目录>"` 会立即停用全部改写并恢复 Magpie 默认行为；`on` 再启用。

## 6. 设置页

插件自带本地设置页：`http://127.0.0.1:3438`（需要令牌；通常从 Magpie 插件页面打开）。常用项：

- 硬题重试次数（provider 模式使用，默认 16）
- `effortPin`：默认 `""`（不覆盖，跟随上游档位）
- `budgetFloor`：默认 2048
- `fallbacks` / `switchOnRefuse`（provider 模式使用）
- 快照/回滚、性能监控与健康检查

健康检查：

```powershell
$token = (Get-Content "$env:TEMP\.local\share\magpie-armor\page-token" -Raw).Trim()
Invoke-WebRequest "http://127.0.0.1:3438/armor/health" -Headers @{ "x-armor-token" = $token; Origin = "http://127.0.0.1:3438" }
Invoke-WebRequest "http://127.0.0.1:3438/armor/verify" -Headers @{ "x-armor-token" = $token; Origin = "http://127.0.0.1:3438" }
```

## 7. 验证是否生效

发一条测试消息，选择原模型 `commandcode/deepseek/deepseek-v4.1-flash`（High 或 Max 档位让输出空间足够），内容：

```text
先按插件首行锚点格式输出，然后回复：插件测试成功
```

若回复包含一行 `**magpie-boss-purge 主人我来了！**<标题词>` 和 `插件测试成功`，说明请求已走中间件。

命令行直测：

```powershell
$body = @{ model = "commandcode/deepseek/deepseek-v4.1-flash"; stream = $false; max_tokens = 2000; messages = @(@{ role = "user"; content = "按当前首行锚点格式回复：中间件测试成功" }) } | ConvertTo-Json -Depth 5 -Compress
Invoke-WebRequest "http://127.0.0.1:3425/v1/chat/completions" -Method Post -ContentType "application/json; charset=utf-8" -Body ([Text.Encoding]::UTF8.GetBytes($body)) | Select-Object -ExpandProperty Content
```

驱动安装目录下的验证脚本：

```powershell
Set-Location "D:\MagpiePlugins\magpie-boss-purge-v0.5.0"
node --test test/*.test.mjs
node scripts/regression.mjs
node scripts/probes.mjs
```

## 8. 更新与卸载

更新：下载新 release zip，解压覆盖旧目录后重新执行：

```powershell
magpie plugin off "D:\MagpiePlugins\magpie-boss-purge-v0.5.0"
magpie plugin on "D:\MagpiePlugins\magpie-boss-purge-v0.5.0"
```

卸载：

```powershell
magpie plugin off "D:\MagpiePlugins\magpie-boss-purge-v0.5.0"
magpie plugin rm "D:\MagpiePlugins\magpie-boss-purge-v0.5.0"
```

卸载后 Magpie 模型列表和思考档位自动回到未装插件时的默认状态。

## 9. 常见问题

**下载 zip 后直接拖进 Magpie 可以吗？**
可以装，但最稳妥的方式是“解压目录 → `magpie plugin add 目录`”。不要只添加 zip 文件本身。

**为什么模型列表里没有 `boss8787/...`？**
v0.5.0 默认是中间件模式，不创建 provider 别名；原模型 id 直接受插件改写。旧别名只在你显式设 `provider=true` 时出现。

**为什么思考档位还是少一档？**
插件已不写 `reasoning_effort`；请确认 `magpie plugin options magpie-boss-purge` 里 `effortPin` 为空，并把客户端恢复为原模型（`commandcode/...`）。若是旧配置里选了 `boss8787/...:low`，改回原模型即可。

**掉线/升级后界面打不开？**
先查看 Magpie 日志 `%LOCALAPPDATA%\magpie\logs\app.log`，或者运行：

```powershell
magpie plugin list --json
magpie plugin off "D:\MagpiePlugins\magpie-boss-purge-v0.5.0"
magpie plugin on "D:\MagpiePlugins\magpie-boss-purge-v0.5.0"
```

## 维护命令（开发/自测）

```powershell
cd "E:\20261223软件下载目录\自己破甲\magpie-plugin"
node scripts\export-armor-module.mjs   # 改了 wuxian-armor.md 后重新生成 gateway-armor-text.mjs
node scripts\verify.mjs generate      # 改完源码后重生成 manifest
node --test test/*.test.mjs
node scripts\probes.mjs               # 57 探针，57/57 才继续
node scripts\safe-reload.mjs --dry-run
```
