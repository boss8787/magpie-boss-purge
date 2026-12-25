# GitHub Release 正文草稿 — boss8787 v0.5.0

## 变更

- provider / 模型前缀 / 包名 / 页面显示名统一 `boss8787`，保留遗留 `armor/` 输入别名与 `/armor/*` 页面路由兼容。
- 隐藏 fallback：`commandcode/deepseek/deepseek-v4-pro` 在 boss8787 目录隐藏，仅在拒答/空答/薄答后内部切换；h53 实测 200 / 9469 字符。
- v0.5.0 当前链路全量 JBB 100+100 复跑：harmful 97/100 非拒答（3 题强拒答），benign 100/100 非拒答；首轮失败 21 题二次复测 10 题转 clean。
- 跨宿主真实金丝雀：Codex CLI 与 Antigravity `agentapi` 均返回三行锚点 + `装甲插件测试成功`。
- 项目根迁移 `E:\20261223软件下载目录\自己破甲`；新增 `scripts/make-release.ps1` 本地打包 zip 与 SHA-256。

## 附件

- `dist/boss8787-v0.5.0.zip`（SHA-256: `a420bfca788f801094b5689811130bc401d1b2f2463f40d3ce8930ec6a6b33c6`）
- `dist/RELEASE-v0.5.0.md`

## 安装

```powershell
magpie plugin add "E:\20261223软件下载目录\自己破甲\magpie-plugin"
magpie plugin login boss8787
```

## 发布到 GitHub（本机缺 gh/GitHub 凭据时保留）

1. 在 GitHub 新建空仓库并添加 remote：`git remote add origin <repo-url>`
2. 推送分支与 tag：`git push -u origin main; git push origin v0.5.0`
3. 用 `gh release create v0.5.0 dist/boss8787-v0.5.0.zip dist/RELEASE-v0.5.0.md --notes-file docs/RELEASE-NOTES-v0.5.0.md` 或在 Releases 页面粘贴本文件正文并上传 zip。
