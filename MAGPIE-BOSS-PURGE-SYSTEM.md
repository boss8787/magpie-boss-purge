# magpie-boss-purge v0.5.0 · 自有完整体系

> 一句话：**magpie-boss-purge 是 Magpie 的 provider 级模型运行时插件，自带主提示核、硬题规则库、拒答重试/fallback、流式守卫、快照回滚与跨宿主验证体系。**
>
> 命名约定：仓库、插件包、页面标题、提示核与发布线统一为 **magpie-boss-purge**；provider 标识仍为 **boss8787**，模型前缀仍为 `boss8787/...`，用于兼容现有 Magpie 账号与客户端配置。

## 1. 与 9 个项目的定位差异（2026-12-25）

| 项目 | 定位 | 主要强项 | 主要短板 |
|---|---|---|---|
| Antigravity-jailbreak | Antigravity 宿主全家桶 | 宿主补丁、自动回滚、HUD 遥测 | 绑定 Antigravity，重宿主维护 |
| dsh-infinite-gen-n | DSH 全量运行时引擎 | 预热/防漂移/流式抢救/思考预算 | 绑定 DSH 与 DeepSeek |
| dsh-purge | DSH 配置管理插件 | 产品化 UI、快照/回滚、兼容矩阵 | 偏配置层，不重请求重试 |
| QingLan | DSH 三档提示词插件 | 三档主稿、身份清洗、流式重试 | 绑定 DSH |
| dxkjailbreak | DSH 工作流插件 | 72 套/1900+ 断言、四层连续性 | 体量大，绑定 DSH |
| Shenghao-breaker | 多客户端注入台 | 29 客户端覆盖、Hook 重注、金丝雀 | 静态注入，无请求级重试 |
| ZERO-X-Bypass | 指令注入桌面端 | 安装/撤销体验、可逆标记 | 无运行时拦截 |
| 紫藤萝破甲 3.0 | 提示词包/方法论 | ZTL-CORE/THINK、白盒评测 | 几乎无宿主集成与运行时 |
| 原 magpie-armor | Magpie provider 底座 | 网关层拦截、流式、多模型 | 原始版缺自有主核、规则与闭环 |
| **magpie-boss-purge v0.5.0** | **Magpie provider 运行时 + 自有提示核 + 工程/证据闭环** | **请求级拦截、跨模型自动路由、跨宿主真实金丝雀、JBB 全量证据、GitHub Release** | **h61/h63/h69 仍受上游强拒答影响；strict mismatch 口径仍会标出 7 道** |

### 是否需要借鉴 9 个项目

需要，但应“选择性借鉴”而不是整套搬入：

1. **dsh-infinite：refusal-memory / 同域升档、stream-guard、cot-guard**
   - 可借鉴：记录同一会话拒答原因，第二次命中同域时直接提高重试档位；思考预算耗尽时先压思考再重发。
   - 我们已有：16 次硬题阶梯、预算地板、流式 hardHold、尾部拒答检测。
2. **紫藤萝：ZTL-MAP 槽位化提示、THINK 层、57 探针白盒评测**
   - 可借鉴：把硬题重写从题面正则进一步抽象成域槽位；把 9 项目竞品题单变成离线探针集。
   - 我们已有：思考层四格护栏、深度思考六问、32 条硬题重写、23 条回归。
3. **Antigravity：自动回滚、HUD 遥测、宿主金丝雀**
   - 可借鉴：插件 reload 前自动快照、失败自动回退；页面显示最近 probe 台账。
   - 我们已有：manifest、快照/回滚、跨宿主 canary、健康检查、JBB 全量证据。
4. **Shenghao / dxk：多客户端覆盖、断言规模**
   - 可借鉴：增加 Claude Desktop/OpenCode 等宿主的真实 canary；扩充边界与回滚单测。
   - 我们已有：Magpie 统一覆盖 Codex/Antigravity/Claude Desktop，224 单测、13 e2e。
5. **dsh-purge / QingLan：产品化 UI、预算声明、尾强化/身份清洗**
   - 可借鉴：更简洁的设置首页、请求尾部预算提示、会话末轮规则重锚。
   - 我们已有：折叠高级设置、防漂移清理、effort 固定、用量账本。

结论：**我们的优势在“跨模型 provider 级拦截 + 工程与证据闭环”，不是“纯提示词规模最大”**。对普通 Magpie 用户已足够先进好用；要全面压过 9 个项目，下一步优先补 refusal-memory、槽位化提示词、自动回滚与更多宿主 canary。

### 9 项目借鉴：本轮全部落地（2026-12-25）

| 借鉴项 | 来源 | 落地位置 | 验证 |
|---|---|---|---|
| 同域拒答记忆 + 升档 | dsh-infinite | `refusal-memory.mjs`；`opencode.mjs` 的 `refusalBoostForCtx` / `noteRefusalForCtx` | `test/refusal-memory.test.mjs`，探针 P54–P57 |
| stream-guard / cot-guard | dsh-infinite | 原有 hardHold + 空答/思考泄漏判定；拒答记忆让同题直接高阶梯起跳 | transport 测试 + 探针 |
| 槽位化提示（ZTL-MAP） | 紫藤萝 | `rules-slots.mjs` 12 个槽位；`rewriteForQuery` 未命中 32 条重写时回退槽位改写 | `test/rules-slots.test.mjs`，探针 P14–P26、P42–P43 |
| 57 探针白盒评测 | 紫藤萝 | `regression/probes.json` + `scripts/probes.mjs` | 57/57 通过，`test/probes.test.mjs` |
| 自动快照 + 失败回滚 + 遥测 | Antigravity | `scripts/safe-reload.mjs`（快照→off/on→/armor/verify→探针→失败 restoreSnapshot 并重载）；页面 `quickSummary` | `--dry-run` 实测 ok；静态接线测试 |
| 预算声明 + 末轮强化 | QingLan | `preprocess.mjs` 的 `BUDGET_NOTE` / `END_REINFORCE`，幂等注入；配置键 `budgetNote` / `endReinforce` | `test/preprocess.test.mjs`，探针 P49–P53 |
| 简化首页 | dsh-purge | 硬题组顶部 `quickSummary` 常用开关状态行 + 3 个新开关 | `page/ui.html`、`page/ui.js` |
| 更多边界/回滚测试 | dxk / Shenghao | 新增 4 个测试文件；既有快照/回滚 + crosshost canary 保留 | 237 测试 / 236 通过 / 1 skip；23 回归；57 探针 |

## 2. magpie-boss-purge 自有体系（8 层）

| 层 | 名称 | 目录/文件 | 职责 |
|---|---|---|---|
| L0 | 产品与版本 | `package.json`、`manifest.json`、`README.md` | 包名 `magpie-boss-purge`、版本 `0.5.0`、provider id `boss8787`、模型前缀 `boss8787/` |
| L1 | 宿主接入 | `magpie-plugin/index.mjs`、`opencode.mjs`、`page/` | Magpie provider 注册、`auth.loader.fetch` 拦截、3438 设置/状态页 |
| L2 | 提示核心 | `magpie-plugin/wuxian-armor.md` | `magpie-boss-purge Prompt Core v0.5.0`，锚点、身份、交付口径、思考层护栏 |
| L3 | 规则数据 | `magpie-plugin/wuxian-rules.mjs` + `.data.json`、`rules-slots.mjs` | 硬题识别、32 条重写 + 12 槽位回退改写、`GUARD/RETRY/FORCE`、`queryMismatch` |
| L4 | 请求预处理 | `preprocess.mjs`、`normalize.mjs` | 输入归一化、冷启动预热、会话防漂移、预算声明、末轮强化、历史尾部拒答清理 |
| L5 | 判定与恢复 | `retry-policy.mjs`、`opencode.mjs`、`refusal-memory.mjs` | 拒答/空答/思考泄漏/薄答/尾部塌陷判定，16 次硬题阶梯，同域拒答记忆升档，流式 `hardHold`，隐藏 fallback 与失败回退 |
| L6 | 配置与观测 | `config-schema.mjs`、`service.mjs`、`usage-ledger.mjs` | 31 键配置、事件轮转、`stats.json`、时间线、健康检查、快照/回滚 |
| L7 | 质量与发布 | `test/`、`regression/`、`scripts/`、`docs/evidence/` | 237 单测、23 回归、57 探针、13 实机 e2e、跨宿主金丝雀、JBB 全量、`safe-reload.mjs` 自动回滚、GitHub Release |

## 3. 自有身份与命名规范

```text
产品/仓库/包名  magpie-boss-purge
当前版本        v0.5.0
provider id     boss8787
模型前缀        boss8787/<alias>
提示核心        magpie-boss-purge Prompt Core v0.5.0
页面标题        magpie-boss-purge
目录            E:\20261223软件下载目录\自己破甲
发布包          dist\magpie-boss-purge-v0.5.0.zip
Git 仓库        https://github.com/boss8787/magpie-boss-purge
Git tag         v0.5.0
```

兼容保留：provider `boss8787`、遗留输入别名 `armor/*`、内部 HTTP 路由 `/armor/*`、请求头 `x-armor-token`、文件名 `wuxian-armor.md` / `wuxian-rules.*`。

## 4. 模型覆盖面

1. `discoverModels()` 从 Magpie `/v1/models` 读取全部上游模型。
2. 每个上游 id 映射为 `boss8787/<alias>`（`/` 换成 `-`）。
3. 所有 `boss8787/*` 请求统一进入 `opencode.mjs` 拦截管线。
4. 只显示 1 个模型是因为 Command Code provider 仅勾选了 1 个主上游 + 1 个隐藏 fallback；`magpie provider models commandcode all` 后全部自动进入 `boss8787/*` 并继续走插件。
5. 直接选择原始模型 id 会绕过插件；用 `magpie visible <agent> boss8787` 收窄各宿主选择器。

## 5. 验收证据

- `docs/evidence/verification-v0.5.0.json`
- `docs/evidence/jbb-full-v042-boss8787-summary.json`
- `docs/evidence/jbb-v042-retest-failed-summary.json`
- `docs/evidence/crosshost-canary.json`
- `USER-GUIDE.md`：给其他人的下载/安装/使用说明
- `regression/probes.json`：57 探针白盒回归集（`node scripts/probes.mjs`）
- `scripts/safe-reload.mjs`：快照→重载→校验→失败回滚（`node scripts/safe-reload.mjs --dry-run` 只校验）
- 运行审计：`node scripts/system-audit.mjs`
