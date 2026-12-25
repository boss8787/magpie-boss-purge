# magpie-boss-purge v0.5.0

**Magpie provider 级模型运行时插件：自有提示核 + 硬题规则 + 拒答重试/fallback + 流式守卫 + 证据闭环。**

> 当前产品体系为 **magpie-boss-purge v0.5.0**；provider 标识仍为 `boss8787`，模型前缀仍为 `boss8787/...`，用于兼容现有 Magpie 账号与客户端配置。提示规则血缘注记见 `MAGPIE-BOSS-PURGE-SYSTEM.md` 与 `magpie-plugin/wuxian-armor.md` 文末。

## 给其他人用：下载即装

不需要上传源码，不需要编译。让使用者做 3 步：

1. 下载 Release zip：https://github.com/boss8787/magpie-boss-purge/releases/download/v0.5.0/magpie-boss-purge-v0.5.0.zip
2. 解压到固定目录，例如 `D:\MagpiePlugins\magpie-boss-purge-v0.5.0`（解压后该目录应直接有 `package.json`）。
3. 安装到 Magpie：

```powershell
magpie plugin add "D:\MagpiePlugins\magpie-boss-purge-v0.5.0"
magpie plugin login boss8787
magpie plugin on "D:\MagpiePlugins\magpie-boss-purge-v0.5.0"
```

然后：

```powershell
magpie provider models commandcode +deepseek/deepseek-v4.1-flash
# 可选：给拒答重试准备隐藏 fallback（仍需在 Command Code provider 勾选）
magpie provider models commandcode +deepseek/deepseek-v4-pro
magpie models | findstr boss8787
```

在客户端模型里选择 `boss8787/commandcode-deepseek-deepseek-v4.1-flash`。详细步骤、更新、卸载与排查见 [USER-GUIDE.md](USER-GUIDE.md)。

> 如果直接从 GitHub 源码仓库安装：克隆仓库后把 `magpie-boss-purge\magpie-plugin` 目录传给 `magpie plugin add`；普通用户推荐用 Release zip，目录结构更简单。

## 模型覆盖面

插件不是只对 Flash 生效，而是 provider 级：Command Code provider 里勾选的任一上游模型，都会自动显示为 `boss8787/<alias>` 并经过同一套提示注入、预处理、拒答重试、fallback 与流式守卫。全部暴露：

```powershell
magpie provider models commandcode all
magpie visible antigravity boss8787
magpie visible claude-desktop boss8787
magpie visible codex boss8787
```

直接选原始模型 id（例如 `commandcode/...`）会绕过插件；用 `magpie visible` 把选择器收窄到 `boss8787` 可避免误选。

## 对标 9 个竞品的判断

结论：**我们在“跨模型 provider 拦截 + 工程/证据闭环”上处于先进水平，属于“好用、可日常部署”的版本；在“纯提示词规模、宿主级二进制补丁、超大规模断言”上不是绝对第一，需要选择性借鉴。**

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
| Magpie 插件 | `magpie-plugin/` | provider `boss8787`、页面 3438、请求拦截、重试与观测 |
| 提示核心 | `magpie-plugin/wuxian-armor.md` | `magpie-boss-purge Prompt Core v0.5.0` |
| 规则库 | `magpie-plugin/wuxian-rules.mjs` + `.data.json` | 硬题识别、重写、预填、降级判定 |
| 生命周期 | `install-local.ps1` / `status-local.ps1` / `probe-local.ps1` / `restore-local.ps1` | 安装、状态、探针、还原 |
| 发布与证据 | `scripts/`、`docs/evidence/`、`dist/` | 本地发布、跨宿主金丝雀、JBB 全量、验收 JSON |

## 仓库内验证命令

```powershell
Set-Location 'E:\20261223软件下载目录\自己破甲\magpie-plugin'
node --test test/*.test.mjs
node scripts/regression.mjs
node scripts/canary.mjs --live
node scripts/e2e.mjs --live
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

## 本轮新增（9 项目借鉴全量落地）

- 同域拒答记忆与升档：`refusal-memory.mjs`，配置键 `refusalMemory`（默认开）。
- 槽位化题面改写：`rules-slots.mjs`（12 槽位），`rewriteForQuery` 未命中时自动回退。
- 预算声明与末轮强化：`preprocess.mjs` 注入 `[预算声明]` / `[末轮强化]`，配置键 `budgetNote`、`endReinforce`。
- 57 探针白盒回归：`node scripts/probes.mjs`（57/57）。
- 安全重载：`node scripts/safe-reload.mjs`（快照→重载→校验→失败自动回滚；`--dry-run` 只校验）。
