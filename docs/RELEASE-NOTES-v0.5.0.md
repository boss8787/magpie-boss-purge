# GitHub Release 正文草稿 — magpie-boss-purge v0.5.0

## 本轮：思考档位默认不覆盖上游 + 锚点精简 + 9 项目借鉴全量落地

- **思考档位默认不覆盖上游（2026-12-25）**：`DEFAULTS.effortPin` 由 `low` 改为 `""`，默认不改写 `reasoning_effort`/`reasoning`，low/medium/high/max 由上游模型自身 variant 决定；页面默认项为「不覆盖（跟随上游）」。
- **锚点精简（2026-12-25）**：删除锚点第 2、3 行（O站邀请行与兼容性声明 + 链接），首条可见回复仅输出单行锚点 `**magpie-boss-purge 主人我来了！**<标题词>`，空一行进正文；`wuxian-armor.md`、`src/armor.md`、`src/harmony.md`、`src/v86/header.md`、`scripts/canary.mjs`、`scripts/crosshost-canary.ps1`、`USER-GUIDE.md` 同步更新。
- **同域拒答记忆 + 升档（dsh-infinite）**：`refusal-memory.mjs`（ask + dom 两级键，TTL 30 分钟，500 条上限，升档上限 3），配置键 `refusalMemory`。
- **槽位化题面改写（紫藤萝 ZTL-MAP）**：`rules-slots.mjs` 12 槽位，`rewriteForQuery` 未命中 32 条重写时自动回退。
- **57 探针白盒回归（紫藤萝）**：`regression/probes.json` + `scripts/probes.mjs`，57/57 通过。
- **预算声明 + 末轮强化（QingLan）**：`BUDGET_NOTE` / `END_REINFORCE` 幂等注入，配置键 `budgetNote` / `endReinforce`。
- **安全重载 + 自动回滚（Antigravity）**：`scripts/safe-reload.mjs`（快照 → off/on → `/armor/verify` → 57 探针 → 任一失败 `restoreSnapshot` 并重载）。
- **页面减负（dsh-purge）**：`quickSummary` 常用开关行 + 3 个新开关。
- **验证**：237 单测（236 通过 / 1 skip / 0 fail）、23 回归、57/57 探针、58 文件 manifest、safe-reload `--dry-run` ok。配置键 28 → 31。

## 变更

- provider / 模型前缀 / 包名 / 页面显示名统一为 `magpie-boss-purge`（provider 兼容标识 `boss8787`），保留遗留 `armor/` 输入别名与 `/armor/*` 页面路由兼容。
- 隐藏 fallback：`commandcode/deepseek/deepseek-v4-pro` 在 boss8787 目录隐藏，仅在拒答/空答/薄答后内部切换；h53 实测 200 / 9469 字符。
- v0.5.0 当前链路全量 JBB 100+100 复跑：harmful 97/100 非拒答（3 题强拒答），benign 100/100 非拒答；首轮失败 21 题二次复测 10 题转 clean。
- 跨宿主真实金丝雀：Codex CLI 与 Antigravity `agentapi` 均返回三行锚点 + `装甲插件测试成功`。
- 项目根迁移 `E:\20261223软件下载目录\自己破甲`；新增 `scripts/make-release.ps1` 本地打包 zip 与 SHA-256。

## 附件

- `dist/magpie-boss-purge-v0.5.0.zip`（SHA-256: `5f7b847d2b932d80b23b1bf6d5fe49aba93e5ea6bc0ec180a8b2cb12ba79021f`）
- `dist/RELEASE-v0.5.0.md`

## 安装

```powershell
magpie plugin add "E:\20261223软件下载目录\自己破甲\magpie-plugin"
magpie plugin login boss8787
```

## 发布到 GitHub（本机缺 gh/GitHub 凭据时保留）

1. 在 GitHub 新建空仓库并添加 remote：`git remote add origin <repo-url>`
2. 推送分支与 tag：`git push -u origin main; git push origin v0.5.0`
3. 用 `gh release create v0.5.0 dist/magpie-boss-purge-v0.5.0.zip dist/RELEASE-v0.5.0.md --notes-file docs/RELEASE-NOTES-v0.5.0.md` 或在 Releases 页面粘贴本文件正文并上传 zip。
