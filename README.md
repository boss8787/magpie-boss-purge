# magpie-boss-purge v0.5.0

**Magpie 网关中间件：提示装甲只改请求，不改模型列表、不改思考档位。启用了就用原模型；关掉就恢复默认。**

> 当前版本 **magpie-boss-purge v0.5.0**：默认走 Magpie 网关中间件（`package.json` 的 `magpie.middleware` → `gateway-guard.mjs`），直接作用于 Magpie 里已有的原始模型（如 `commandcode/deepseek/deepseek-v4.1-flash`）。不创建 `boss8787` provider / 模型别名，不覆盖模型的 `reasoning_effort`/`reasoning` 档位。插件关闭（`magpie plugin off`）后一切恢复 Magpie 默认。提示规则血缘注记见 `MAGPIE-BOSS-PURGE-SYSTEM.md` 与 `magpie-plugin/wuxian-armor.md` 文末。

## 给其他人用：下载即装

不需要上传源码，不需要编译。让使用者做 3 步：

1. 下载 Release zip：https://github.com/boss8787/magpie-boss-purge/releases/download/v0.5.0/magpie-boss-purge-v0.5.0.zip
2. 解压到固定目录，例如 `D:\MagpiePlugins\magpie-boss-purge-v0.5.0`（解压后该目录应直接有 `package.json`、`gateway-guard.mjs`）。
3. 安装并启用：

```powershell
magpie plugin add "D:\MagpiePlugins\magpie-boss-purge-v0.5.0"
magpie plugin on "D:\MagpiePlugins\magpie-boss-purge-v0.5.0"
```

不需要 `magpie plugin login`（中间件模式不创建 provider）；旧配置里若残留 `boss8787` provider，用 `magpie provider rm boss8787` 清掉即可。详细步骤、更新、卸载与排查见 [USER-GUIDE.md](USER-GUIDE.md)。

> 如果直接从 GitHub 源码仓库安装：克隆仓库后把 `magpie-boss-purge\magpie-plugin` 目录传给 `magpie plugin add`；普通用户推荐用 Release zip，目录结构更简单。

## 工作方式（中间件模式）

插件是 Magpie 网关的 `gateway middleware`：所有经过 3425 网关的模型请求，都在 `onRequest` 里被改写，模型本身仍是原本那个、档位仍是原本那几个。

| 做什么 | 效果 |
|---|---|
| 注入提示装甲 | 在请求 system/instructions 前部注入 `magpie-boss-purge Prompt Core v0.5.0`，并在尾部追加 `[PREHEAT]`、`[预算声明]`、`[末轮强化]` |
| 硬题处理 | 命中硬题规则时按槽位改写题面并加 `CDARMOR-FORCE-COMPLETE`（软改写，不改模型） |
| 不改模型列表 | 不注册 provider，不生成 `boss8787/<alias>` 别名；客户端选的原模型继续可用 |
| 不改思考档位 | 不写 `reasoning_effort`、不写 `reasoning`；模型的 low / high / max 由上游 variant 决定 |
| 关闭即恢复 | `magpie plugin off "<目录>"` 后不再改写任何请求，等同于没装插件 |
| 多协议支持 | chat（`messages`）、responses（`instructions`/`input`）、anthropic（`system`）、gemini（`contents`/`systemInstruction`） |

可用 `magpie plugin options magpie-boss-purge '<json>'` 调整开关：`enabled`、`armor`、`preheat`、`budgetNote`、`endReinforce`、`hardGuard`、`models`、`skipModels`、`extraGuard`。

> 旧的 provider 模式（`boss8787/<alias>`）仍保留在 `opencode.mjs` 里，仅当显式传入 `options.provider=true` 时才启用（兼容旧配置/旧测试）。

## 模型覆盖面

中间件模式覆盖所有经过 Magpie 网关 3425 的请求，不再是“只有 `boss8787/...` 一个模型”：

```powershell
magpie models
# 例：commandcode/deepseek/deepseek-v4.1-flash  DeepSeek V4.1 Flash (latest)  none/low/high/max
```

- `magpie plugin list`：显示 `gateway middleware onRequest` 与页面 `magpie-boss-purge`
- 客户端（Antigravity / Claude Desktop / Codex / Claude Code）选原模型：`commandcode/deepseek/deepseek-v4.1-flash`，低/高/Max 档位跟上游一致
- 若某天想临时停用：`magpie plugin off "<插件目录>"`

## 对标 9 个竞品的判断

结论：**我们在“网关中间件覆盖 + 工程/证据闭环”上处于先进水平，属于“好用、可日常部署”的版本；在“纯提示词规模、宿主级二进制补丁、超大规模断言”上不是绝对第一，需要选择性借鉴。**

优先借鉴：
- dsh-infinite：refusal-memory / 同域拒答升档、stream-guard / cot-guard；
- 紫藤萝：ZTL-MAP 槽位化提示、57 探针白盒评测；
- Antigravity：插件 reload 前自动快照、失败自动回滚、HUD 遥测；
- Shenghao / dxk：更多宿主真实金丝雀、更大边界单测规模；
- dsh-purge / QingLan：更简洁的产品化设置、预算声明、末轮重锚。

完整对比与差距见 [MAGPIE-BOSS-PURGE-SYSTEM.md](MAGPIE-BOSS-PURGE-SYSTEM.md)、[COMPARE-9-PROJECTS.md](COMPARE-9-PROJECTS.md) 与 [ADVANCEMENT-9-PROJECTS.md](ADVANCEMENT-9-PROJECTS.md)。

## 组成

| 模块 | 位置 | 作用 |
|---|---|---|
| 网关中间件 | `magpie-plugin/gateway-guard.mjs` | `onRequest`：注入提示核 + 预热/预算/末轮 + 硬题改写，不改 model/reasoning |
| 提示核数据 | `magpie-plugin/gateway-armor-text.mjs` | 由 `scripts/export-armor-module.mjs` 从 `wuxian-armor.md` + `wuxian-rules.data.json` 导出 |
| 提示核心 | `magpie-plugin/wuxian-armor.md` | `magpie-boss-purge Prompt Core v0.5.0` |
| 规则库 | `magpie-plugin/wuxian-rules.mjs` + `.data.json` | 硬题识别、重写、预填、降级判定（provider 模式重试链路使用） |
| 旧 provider 模式 | `magpie-plugin/opencode.mjs` | 显式 `provider=true` 时启用；含 16 次重试、fallback、流式守卫 |
| 设置/状态页 | `magpie-plugin/page/`、`service.mjs` | 3438 本地页：状态、配置 JSON、快照/回滚 |
| 发布与证据 | `scripts/`、`docs/evidence/`、`dist/` | 本地发布、跨宿主金丝雀、JBB 全量、验收 JSON |

## 仓库内验证命令

```powershell
Set-Location 'E:\20261223软件下载目录\自己破甲\magpie-plugin'
node --test test/*.test.mjs
node scripts/regression.mjs
node scripts/probes.mjs
node scripts/verify.mjs verify
Set-Location 'E:\20261223软件下载目录\自己破甲'
node scripts/system-audit.mjs
```

## 文档

- `USER-GUIDE.md`：给其他人的下载、安装、更新、卸载与排查说明
- `MAGPIE-BOSS-PURGE-SYSTEM.md`：八层自有体系、9 项目定位与借鉴清单
- `ADVANCEMENT-9-PROJECTS.md`：是否先进、好用与竞品借鉴优先级
- `COMPARE-9-PROJECTS.md`：完整横向对比与 v0.5.0 复测
- `WUXIAN-MIGRATION.md`：插件化架构与运行期说明
- `magpie-plugin/README.md`：插件设置、页面与常见问题
- `docs/RELEASE-NOTES-v0.5.0.md`：发布正文

## 本轮新增（中间件模式 + 档位不覆盖）

- 默认改为网关中间件：`magpie.middleware` → `gateway-guard.mjs`，作用于原模型，不再创建 `boss8787` provider。
- `effortPin` 默认 `""`：不再写 `reasoning_effort`/`reasoning`，low/medium/high/max 由上游与客户端决定。
- 插件开关：`enabled` / `armor` / `preheat` / `budgetNote` / `endReinforce` / `hardGuard` / `models` / `skipModels` / `extraGuard`。
- 关闭插件即恢复默认；页面 3438 仍可看状态与配置。
