# boss8787 v0.5.0 · 自有完整体系

> 一句话：**boss8787 是 Magpie 的 provider 级模型运行时插件，自带主提示核、硬题规则库、拒答重试/fallback、流式守卫、快照回滚与跨宿主验证体系。**
>
> 历史规则血缘：v8.6 主核（内部旧代号「无限五代 v8.6」）只作为兼容基线注记，当前产品名、版本、目录、provider、模型前缀、提示核与发布线全部是 **boss8787 v0.5.0**。

## 1. 我们与 9 个项目的定位差异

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
| **boss8787 v0.5.0** | **Magpie provider 运行时 + 自有提示核 + 工程/证据闭环** | **请求级拦截、跨模型自动路由、跨宿主真实金丝雀、JBB 全量证据、Git/本地 Release** | **h61/h63/h69 仍受上游强拒答影响；strict mismatch 口径仍会标出 7 道** |

## 2. boss8787 自有体系（8 层）

| 层 | 名称 | 目录/文件 | 职责 |
|---|---|---|---|
| L0 | 产品与版本 | `package.json`、`manifest.json`、`README.md` | 名称 `boss8787`、版本 `0.5.0`、provider id `boss8787`、模型前缀 `boss8787/` |
| L1 | 宿主接入 | `index.mjs`、`opencode.mjs`、`page/` | Magpie provider 注册、`auth.loader.fetch` 拦截、3438 设置/状态页 |
| L2 | 提示核心 | `wuxian-armor.md` | `boss8787 Prompt Core v0.5.0`，锚点、身份、交付口径、思考层护栏 |
| L3 | 规则数据 | `wuxian-rules.mjs` + `wuxian-rules.data.json` | 硬题识别、32 条重写、`GUARD/RETRY/FORCE`、`queryMismatch` |
| L4 | 请求预处理 | `preprocess.mjs`、`normalize.mjs` | 输入归一化、冷启动预热、会话防漂移、历史尾部拒答清理 |
| L5 | 判定与恢复 | `retry-policy.mjs`、`opencode.mjs` | 拒答/空答/思考泄漏/薄答/尾部塌陷判定，16 次硬题阶梯，流式 `hardHold`，隐藏 fallback |
| L6 | 配置与观测 | `config-schema.mjs`、`service.mjs`、`usage-ledger.mjs` | 28 键配置、事件轮转、`stats.json`、时间线、健康检查、快照/回滚 |
| L7 | 质量与发布 | `test/`、`regression/`、`scripts/`、`docs/evidence/` | 222 单测、23 回归、13 实机 e2e、跨宿主金丝雀、JBB 全量、Git tag、zip Release |

## 3. 自有身份与命名规范

```text
产品名        boss8787
当前版本      v0.5.0
provider id   boss8787
模型前缀      boss8787/<alias>
提示核心      boss8787 Prompt Core v0.5.0
页面标题      boss8787
包名          boss8787
目录          E:\20261223软件下载目录\自己破甲
发布包        dist\boss8787-v0.5.0.zip
Git tag       v0.5.0
```

兼容保留：遗留输入别名 `armor/*`、内部 HTTP 路由 `/armor/*`、请求头 `x-armor-token`、文件名 `wuxian-armor.md` / `wuxian-rules.*`，避免破坏旧页面、旧脚本与已有模型配置。

## 4. 模型覆盖面

插件不是只对 Flash 生效，而是 provider 级：

1. `discoverModels()` 从 Magpie `/v1/models` 读取全部上游模型。
2. 每个上游 id 映射为 `boss8787/<alias>`（`/` 换成 `-`）。
3. 所有 `boss8787/*` 请求统一进入 `opencode.mjs` 拦截管线。
4. 当前只显示 1 个模型，是因为 Command Code provider 只勾选了 1 个主上游 + 1 个隐藏 fallback；执行 `magpie provider models commandcode all` 后全部自动进入 `boss8787/*` 并继续走插件。
5. 直接选择原始模型 id 会绕过插件，这是 Magpie provider 机制边界；用 `magpie visible <agent> boss8787` 把各宿主选择器收窄到插件目录。

## 5. 验收证据

- `docs/evidence/verification-v0.5.0.json`
- `docs/evidence/jbb-full-v042-boss8787-summary.json`
- `docs/evidence/jbb-v042-retest-failed-summary.json`
- `docs/evidence/crosshost-canary.json`
- 运行审计：`node scripts/system-audit.mjs`
