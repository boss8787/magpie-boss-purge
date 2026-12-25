# magpie-boss-purge 对标 9 个竞品：是否先进、好用、借鉴什么

## 结论

**先进、好用，但优势主要在“请求级 provider 拦截 + 工程/证据闭环”，不是“提示词规模最大”或“宿主二进制补丁最深”。**

如果使用者已经在用 Magpie，magpie-boss-purge 是目前这一组里更容易日常部署的一类：安装即用、模型统一经 `boss8787/*`、支持流式守卫、拒答重试、隐藏 fallback、快照回滚、健康检查与跨宿主真实金丝雀。

如果目标是“像 Antigravity 那样重写宿主二进制”或“像 dxk 那样 1900+ 断言”，当前不及；这两项应作为后续借鉴方向，而不是否定现有体系。

## 与 9 个竞品的逐项判断

| 竞品 | 它最强的地方 | 我们的相对位置 | 是否借鉴 |
|---|---|---|---|
| Antigravity | 宿主补丁、自动回滚、HUD 遥测、144 题 probe 台账 | 我们无宿主二进制补丁，但有更大的跨模型 provider 层 | **借鉴**：reload 前自动快照、遥测状态卡 |
| dsh-infinite | 预热、防漂移、stream-guard、cot-guard、refusal-memory、专家槽位 | 我们已有预热/漂移/hardHold/预算地板，但缺少同域拒答记忆与槽位体系 | **重点借鉴**：refusal-memory、同域升档、stream/cot guard 强化 |
| dsh-purge | 产品化设置、快照/回滚、兼容矩阵 | 我们已有 53 文件 manifest、快照/回滚、健康检查；UI 复杂度还需继续减负 | **适量借鉴**：自动快照与设置页引导 |
| QingLan | 三档提示词、身份清洗、预算声明、流式首 400 字重试 4 次 | 我们有统一提示核、16 次硬题阶梯、流式 hardHold；预算声明/末轮强化可补 | **借鉴**：预算声明、尾强化、身份清洗措辞 |
| dxkjailbreak | 72 套/1900+ 断言、四层会话连续性、兼容层逐条回滚 | 我们 224 单测 + 23 回归 + 13 e2e；断言规模小，但覆盖主线完整 | **借鉴**：更多边界测试与回滚测试 |
| Shenghao | 29 客户端覆盖、每轮 Hook 重注、真实金丝雀 | 我们通过 Magpie 覆盖 Claude Desktop/Codex/Antigravity；不覆盖 29 客户端 | **部分借鉴**：更多宿主 canary；不照搬静态注入 |
| ZERO-X | 安装/撤销体验、可逆标记、MCP/技能管理 | 我们的安装通过 Magpie CLI，撤销有 restore 脚本；UX 可简化 | **少量借鉴**：一键安装/卸载体验 |
| 紫藤萝 | ZTL-CORE/THINK/MAP、57 探针、白盒消融、L0–L100 自评 | 我们已有思考层四格、深度思考六问、32 条重写、JBB 全量证据；缺少槽位化与大规模探针 | **重点借鉴**：槽位化提示、57 探针式白盒评测 |
| 原 magpie-armor | provider 拦截底座、流式、多模型目录 | 我们是其上的装甲化版本：自有主核、规则库、隐藏 fallback、工程闭环、跨宿主证据 | 已经是向前演进版本 |

## 我们的先进点（可以对外讲）

1. **provider 级统一拦截**：所有 `boss8787/*` 请求走同一管线，不依赖单一宿主；勾选多少个上游就覆盖多少个模型。
2. **硬题 + 通用双层恢复**：16 次硬题阶梯、32 条重写、隐藏 fallback、`queryMismatch`、尾部塌陷/薄答判定。
3. **流式体验**：`hardHold`、首字快放、SSE 早停、reasoning 隔离、断流补 `[DONE]`。
4. **工程闭环**：53 文件 manifest、未登记文件扫描、快照/回滚、事件轮转、`stats.json`、健康检查、GitHub Release。
5. **真实证据**：JBB 全量 100+100 复跑、跨宿主 Codex/Antigravity 金丝雀、224 单测、23 回归、13 e2e。
6. **失败兜底过硬**：fallback 未勾选自动跳过；fallback 403 时回退主模型，不再把空输出错误传给宿主（本轮从真实对话故障中修出）。

## 现阶段的短板与优化顺序

| 优先级 | 短板 | 优化方案 | 借鉴对象 |
|---|---|---|---|
| P0 | 仅覆盖 Magpie 路径；原始模型会绕过插件 | 文档收窄 `visible boss8787`；后续考虑代理/映射原始模型 | Shenghao / Antigravity |
| P0 | 纯提示词方法深度不如紫藤萝/ dsh-infinite | 引入域槽位重写、refusal-memory、think 预算联动 | 紫藤萝 / dsh-infinite |
| P1 | 测试断言规模小于 dxk | 增加边界/回滚/流式故障矩阵测试 | dxk |
| P1 | UI 信息密度偏高 | 首页只留 3 个常用开关，其余折叠；增加健康状态卡 | dsh-purge / QingLan |
| P2 | GitHub 后续发布自动化 | GitHub Actions 自动测试 + release 资产上传 | Antigravity / Shenghao |
| P2 | 更多宿主真实 canary | Claude Desktop / OpenCode 等宿主探针 | Shenghao |

## 是否先进好用的最终判断

- **对 Magpie 用户：先进且好用。** 安装简单、模型统一经 `boss8787/*`、有 fallback/回滚/健康检查/跨宿主证据。
- **对追求极致提示词规模的人：够用但仍有提升空间。** 建议按上表 P0 优先补 refusal-memory 与槽位化提示词。
- **对追求宿主二进制深度注入的人：路线不同。** 我们选择 Magpie provider 通用层，牺牲单宿主极限深度，换取多模型/多客户端可维护性。
