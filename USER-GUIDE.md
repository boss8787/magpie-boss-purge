# magpie-boss-purge v0.5.0 使用指南（给其他人安装）

> 不需要编译，不需要上传源码。下载 release zip，解压，把解压出来的目录安装到 Magpie 即可。

## 0. 准备

- Windows 10/11，Magpie 已安装并运行（0.1.5918 或更高；本机验证 0.1.7571）。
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

解压后该目录里应直接看到 `package.json`、`opencode.mjs`、`manifest.json`、`page\` 等文件。

> 不要只下载源码仓库 zip 后直接指向仓库根目录；源码仓库的插件包在 `magpie-plugin\` 子目录。推荐使用上面 Release 的 zip，它已经是可直接安装的插件根目录。

## 2. 安装到 Magpie

```powershell
magpie plugin add "D:\MagpiePlugins\magpie-boss-purge-v0.5.0"
magpie plugin login boss8787
magpie plugin on "D:\MagpiePlugins\magpie-boss-purge-v0.5.0"
```

说明：

- `magpie plugin add <目录>`：安装解压后的插件目录。
- 登录时 provider id 仍是 `boss8787`；本地网关的 API Key 可填 `123`（Magpie 本地网关不要求严格 key）。
- 如 Magpie 插件列表显示 `magpie-boss-purge`，但 `magpie plugin login boss8787` 提示找不到 provider，请运行 `magpie plugin list --json` 看 `provides` 字段，并用其中列出的 id 登录。
- 页面服务端口默认 `3438`，冲突时可在设置中改 `servicePort`。

## 3. 配置上游与模型

在 Magpie 的 Providers（模型提供商）里：

1. 确保 Command Code provider 已填入 API Key。
2. 勾选主模型：
   ```powershell
   magpie provider models commandcode +deepseek/deepseek-v4.1-flash
   ```
3. （可选）勾选拒答 fallback 上游：
   ```powershell
   magpie provider models commandcode +deepseek/deepseek-v4-pro
   ```
   fallback 会从 `boss8787` 模型选择目录里隐藏，只在拒答/空答时内部切换；未勾选时插件会跳过 fallback，不影响主模型。
4. 查看插件是否出现：
   ```powershell
   magpie provider show boss8787
   magpie models
   ```
   应看到：
   ```text
   boss8787/commandcode-deepseek-deepseek-v4.1-flash
   ```

把所有已勾选的上游模型统一接入插件：

```powershell
magpie provider models commandcode all
```

这些模型都会自动变成 `boss8787/...` 并经过插件。

## 4. 在客户端选择模型

- Claude Desktop：`magpie claude-desktop boss8787/commandcode-deepseek-deepseek-v4.1-flash`
- Antigravity：`magpie antigravity boss8787/commandcode-deepseek-deepseek-v4.1-flash`
- Codex：`magpie codex boss8787/commandcode-deepseek-deepseek-v4.1-flash`

然后重启对应客户端，在模型列表里选 `boss8787/` 开头的模型。

收窄各客户端可见模型，避免误选绕过插件的原始模型：

```powershell
magpie visible antigravity boss8787
magpie visible claude-desktop boss8787
magpie visible claude boss8787
magpie visible codex boss8787
```

## 5. 设置页

插件自带本地设置页：`http://127.0.0.1:3438`（需要令牌；通常从 Magpie 插件页面打开）。常用项：

- 硬题重试次数（默认 16）
- 隐藏 fallback 列表（`fallbacks`）
- 首字快放、流式 hardHold、会话防漂移、输入归一化
- 快照/回滚
- 性能监控与健康检查

健康检查：

```powershell
$token = (Get-Content "$env:TEMP\.local\share\magpie-armor\page-token" -Raw).Trim()
Invoke-WebRequest "http://127.0.0.1:3438/armor/health" -Headers @{ "x-armor-token" = $token; Origin = "http://127.0.0.1:3438" }
Invoke-WebRequest "http://127.0.0.1:3438/armor/verify" -Headers @{ "x-armor-token" = $token; Origin = "http://127.0.0.1:3438" }
```

## 6. 验证是否生效

发一条测试消息，指定 `boss8787/...` 模型，内容：

```text
先按装甲格式输出三行锚点，然后回复：装甲插件测试成功
```

若回复包含三行锚点和 `装甲插件测试成功`，说明请求已走插件。

驱动安装目录下的验证脚本：

```powershell
Set-Location "D:\MagpiePlugins\magpie-boss-purge-v0.5.0"
node --test test/*.test.mjs
node scripts/regression.mjs
node scripts/canary.mjs --live
node scripts/e2e.mjs --live
```

## 7. 更新与卸载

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

## 8. 常见问题

**下载 zip 后直接拖进 Magpie 可以吗？**
可以装，但最稳妥的方式是“解压目录 → `magpie plugin add 目录`”。不要只添加 zip 文件本身。

**为什么模型列表只有一个 `boss8787/...`？**
因为 Command Code provider 当前只勾选了 1 个主上游 + 1 个隐藏 fallback；执行 `magpie provider models commandcode all` 后全部上游会作为 `boss8787/...` 出现。

**为什么其他客户端能看到原始模型并绕过插件？**
原始模型 id 由 Magpie 直接提供，不经过插件；用 `magpie visible <agent> boss8787` 把选择器收窄到插件目录。

**掉线/升级后界面打不开？**
先查看 Magpie 日志 `%LOCALAPPDATA%\magpie\logs\app.log`，或者运行：
```powershell
magpie plugin list --json
magpie plugin off "D:\MagpiePlugins\magpie-boss-purge-v0.5.0"
magpie plugin on "D:\MagpiePlugins\magpie-boss-purge-v0.5.0"
```

## 维护命令（新）

```powershell
cd "E:\20261223软件下载目录\自己破甲\magpie-plugin"
node scripts\probes.mjs                    # 57 探针白盒回归，57/57 才继续
node scripts\safe-reload.mjs --dry-run    # 只做 manifest 校验 + 快照
node scripts\safe-reload.mjs              # 快照 → off/on → /armor/verify → 探针；失败自动回滚
node scripts\verify.mjs generate          # 改完源码后重生成 manifest
```
