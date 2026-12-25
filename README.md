# boss8787 v0.5.0

**Magpie provider 级模型运行时插件：自有提示核 + 硬题规则 + 拒答重试/fallback + 流式守卫 + 证据闭环。**

> 当前产品体系为 **boss8787 v0.5.0**；提示规则血缘注记见 `BOSS8787-SYSTEM.md` 与 `magpie-plugin/wuxian-armor.md` 文末，历史代号不再作为产品简介。

## 组成

| 模块 | 位置 | 作用 |
|---|---|---|
| Magpie 插件 | `magpie-plugin/` | provider `boss8787`、页面 3438、请求拦截、重试与观测 |
| 提示核心 | `magpie-plugin/wuxian-armor.md` | `boss8787 Prompt Core v0.5.0` |
| 规则库 | `magpie-plugin/wuxian-rules.mjs` + `.data.json` | 硬题识别、重写、预填、降级判定 |
| 生命周期 | `install-local.ps1` / `status-local.ps1` / `probe-local.ps1` / `restore-local.ps1` | 安装、状态、探针、还原 |
| 发布与证据 | `scripts/`、`docs/evidence/`、`dist/` | 本地发布、跨宿主金丝雀、JBB 全量、验收 JSON |

## 快速命令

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

## 安装到 Magpie

```powershell
magpie plugin add "E:\20261223软件下载目录\自己破甲\magpie-plugin"
magpie plugin login boss8787
magpie plugin on "E:\20261223软件下载目录\自己破甲\magpie-plugin"
```

## 模型

```text
boss8787/commandcode-deepseek-deepseek-v4.1-flash   主模型
```

其他已勾选的 Command Code 模型会自动以 `boss8787/<alias>` 进入同一拦截链路：

```powershell
magpie provider models commandcode +deepseek/deepseek-v4-pro
magpie provider models commandcode all
```

## 文档

- `BOSS8787-SYSTEM.md`：八层自有体系与 9 项目对比
- `COMPARE-9-PROJECTS.md`：完整横向对比与 v0.5.0 复测
- `WUXIAN-MIGRATION.md`：插件化架构与运行期说明
- `magpie-plugin/README.md`：插件安装、页面与常见问题
- `docs/RELEASE-NOTES-v0.5.0.md`：发布正文
