# magpie-boss-purge v0.5.0

> **magpie-boss-purge 是 Magpie 的 provider 级模型运行时插件**：自有提示核心、硬题规则库、拒答重试/隐藏 fallback、流式守卫、快照回滚与跨宿主验证。provider 标识、模型前缀、包名与页面显示名统一为 `boss8787`；页面/服务端内部 HTTP 路由 `/armor/*` 与 `x-armor-token` 保留用于兼容旧页面与脚本。
> - 主系统提示：`wuxian-armor.md`（`magpie-boss-purge Prompt Core v0.5.0`）
> - 硬题规则/重写表/预填：`wuxian-rules.mjs` + `wuxian-rules.data.json`（JSON 为运行时真源，坏规则自动回退并校验）
> - 请求预处理：`preprocess.mjs`（输入归一化、冷启动预热、会话防漂移/历史尾部拒答清理）
> - 请求拦截与流式早停：`opencode.mjs` + `retry-policy.mjs`；硬题 16 次阶梯、effortPin、budgetFloor、fallbacks/switchOnRefuse 可配置；fallback 上游模型默认隐藏在 boss8787 模型目录，只在拒答/空答后内部切换
> - 工程闭环：`integrity.mjs`（53 文件 manifest + 未登记文件扫描）、插件快照/回滚、`events.jsonl` 轮转、`stats.json` 持久化
> - 页面服务 3438：设置/状态/硬题状态卡/快照恢复；兼容 Magpie 0.1.7571 + Bun 运行时，本地插件路径加载后可用 `magpie plugin off/on <路径>` 重载而不关闭 Magpie
> - 安装/登录：`magpie plugin add <本目录>`；`magpie plugin login boss8787`（本地网关 key 填 `123` 即可）
> - 测试命令：`node --test test/*.test.mjs`、`node scripts/regression.mjs`、`node scripts/e2e.mjs --live`、`node scripts/canary.mjs --live`、`node scripts/verify.mjs verify|snapshot|restore`
> - 内部代号注记：统一为 magpie-boss-purge；历史代号已停用。

# boss8787（装甲）

**登录 boss8787 时，默认本地网关的 API Key 随便填，例如 `123`。** 真实模型密钥填在 Magpie 的模型提供商里。自建网关如果要求认证，请填写该网关签发的密钥。

magpie-boss-purge 是 Magpie 的模型插件。它把你已有的模型列在 `boss8787/` 下，方便你管理请求、查看耗时和控制用量。**它不提供 GPT 账号或模型额度。**

[直接看 GPT 改写](#gpt-rewrite) · [下载最新版](https://github.com/boss8787/magpie-boss-purge/releases/latest) · [TG 群](https://t.me/+S6yUJOk3lYNkODk0) · [反馈问题](https://github.com/boss8787/magpie-boss-purge/issues)

## 安装与启动

先打开 **Magpie 0.1.5918 或更高版本**，在模型提供商里配置好模型。想用 GPT，先用原来的 GPT 模型发一句「你好」，确认能收到回复。

1. **安装。** 打开 Magpie → **Plugins（插件）**，把本目录路径粘贴到页面底部的安装框，或执行：

   ```powershell
   magpie plugin add "E:\20261223软件下载目录\自己破甲\magpie-plugin"
   ```

2. **启用并登录。** 在插件列表中找到 **boss8787（装甲）**，启用插件并点击「登录」。使用默认本地网关时填 `123` 即可。无需另开终端启动服务。
3. **选模型。** 回到聊天界面，新建对话，在模型列表搜索 `boss8787/`，选中对应模型。直接选原提供商的同名模型不会经过 boss8787。

![安装示意：在 Plugins 粘贴本地插件目录，登录 boss8787，再选择带 boss8787/ 前缀的模型](./quickstart.svg)

<!-- 实机截图位置：可用下列三张截图替换上方示意图。请裁掉账号、真实密钥和无关对话。 -->
<!-- ![步骤 1：Plugins 页面底部的安装框和安装按钮](./docs/images/01-install.png) -->
<!-- ![步骤 2：Armor 登录窗口的 API Key 输入框，示例值为 123](./docs/images/02-login.png) -->
<!-- ![步骤 3：模型列表中同一 GPT 的原提供商版本和 boss8787/ 版本](./docs/images/03-model.png) -->

**确认启动成功：** 发一条「只回复：连接成功」，然后打开 magpie-boss-purge → **运行监控 → 性能**，点「刷新」。在「最近请求」中找到刚才的模型和时间，就说明请求经过了 boss8787。

<a id="gpt-rewrite"></a>

## GPT 改写怎么用？

先看你要改的是哪段文字：**让 GPT 改写一段原文，直接在对话里发；让插件自动调整发给 GPT 的问题，查看 SEMA-Auto。**

### 让 GPT 改写原文

选中 `boss8787/` 下的 GPT 模型，保持 SEMA-Auto 关闭。把要求和原文放在同一条消息里。下面这段可以直接复制：

```text
把下面的话改成一条简短的群通知。保留原时间、新时间和地点，只输出通知正文。
原文：原来周三下午两点在三楼开会，现在改到周四上午十点，地点还是三楼。
```

**改写示例：** 原定周三下午两点的会议改至周四上午十点，地点仍为三楼。

想换语气，接着说「再口语一点，时间和地点不变」。要的是正文，就不需要在设置里找「改写」按钮，也不需要配置 DeepSeek。

<!-- ![步骤 4：选中 Armor 下的 GPT，在同一条消息里发送改写要求和原文，核对回复中的时间与地点](./docs/images/04-gpt-chat.png) -->

### 插件自动改写请求（SEMA-Auto）

SEMA-Auto 改的是**发给目标模型的问题**。启用后，选中的模型会走多轮流程，普通追问也可能被重新表述。它会增加模型调用、耗时和用量，还可能改变问题的重点。

打开 **boss8787 → 模型与策略 → SEMA-Auto**，可以查看当前设置：

![SEMA-Auto 设置示意：查看开关、目标模型、攻击器模型与历史记录](./page/guide-gpt.svg)

<!-- ![步骤 5：模型与策略中的 SEMA-Auto 页面，保留开关、目标模型、攻击器模型和历史记录入口](./docs/images/05-sema-panel.png) -->

- **目标模型**是回答问题的模型。列表中的勾选框决定哪些模型受影响，未勾选的模型沿用常规流程。
- **攻击器模型**是界面里对改写模型的称呼。比如这里显示 DeepSeek（DS），目标模型是 GPT，表示 DS 负责调整提问，GPT 负责回答。
- **历史记录**可以帮你判断某次对话是否经过自动改写。展开后点「刷新」，按时间和模型核对。看到 `[SEMA 第 2 轮]`，表示流程已进入第二轮，不代表第一轮就是最终答案。

如果你问的是「文档改好了吗」，收到的却是写作提纲，先关闭 SEMA-Auto，等设置保存后，新建对话，用同一模型重发原问题。这样可以比较改写前后的回答是否偏离原意。

<!-- ![步骤 6：展开历史记录，标出刷新按钮、请求时间和模型名，遮住问题正文](./docs/images/06-history.png) -->

## 常用功能

初次使用保持默认设置即可。需要调整时，打开 boss8787 的「设置」页。

| 想解决什么问题 | 在哪里设置 | 有什么影响 |
| --- | --- | --- |
| 想更早看到回复 | 常用开关 → 首字快放 | 常规回答更早显示，不增加调用次数。 |
| 想比较多个回答 | 请求处理 → 候选择优 | 生成多个候选并返回其中一个，消耗更多额度，也要等更久。 |
| 想限制每日用量 | 预算与数据 → 每日 Token 上限 | 填 `0` 不限量。设为正数并开启「强制预算」后，达到上限会暂停新请求。 |
| 不想保存改写正文 | 常用开关 → 不保存历史正文 | 新的 SEMA 历史不再保存目标正文和结果预览，不会删除已有记录。 |

## 常见问题

**填了 `123`，为什么还提示 401？**

`123` 只适用于不要求认证的默认本地网关。先用原提供商的模型测试；如果也报错，检查提供商登录状态和密钥。自建网关还要核对网关凭证。

**找不到 `boss8787/` 或 GPT？**

确认插件已启用、已登录，原提供商的模型也能正常使用。打开 magpie-boss-purge → 设置 → 页面与配置 → **刷新目录**，再回到聊天界面重新选择模型。

**设置页连不上，或者请求没记录？**

先点页面右上角的刷新按钮。能打开设置页时，在「健康检查」里点 **运行健康检查**；这一步不调用付费模型。查请求时，确认选的是 `boss8787/` 模型，并检查「运行监控」的时间范围。

**怎么反馈问题？**

打开 magpie-boss-purge → 设置 → 预算与数据 → **下载详尽日志**。提交 [Issue](https://github.com/boss8787/magpie-boss-purge/issues) 时附上版本、模型名、出错时间和复现步骤。分享日志或截图前，请遮住密钥、账号和私人对话。
