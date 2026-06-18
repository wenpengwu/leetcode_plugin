# LeetCode CN 助手 — Edge 浏览器扩展

在 leetcode.cn 答题时，把当前题目共享给侧栏 AI 提问思路；每天打开 leetcode.cn 时若每日一题未答则弹一次系统通知（每天只提醒一次）。

## 功能

- **题目共享**：打开 `leetcode.cn/problems/<slug>/` 题目页时，自动抓取题目标题/编号/难度/题面/当前语言函数签名，显示在侧栏。
- **AI 思路问答**：侧栏输入框向 LLM 提问，AI 默认给思路而非完整代码（system prompt 引导）。
- **每日一题提醒**：打开 leetcode.cn 任意页面时检查今日每日一题是否已 AC，未答则弹系统通知（点击跳题），每天最多一次。

## 安装（Edge 开发者模式）

1. 打开 Edge，地址栏输入 `edge://extensions`。
2. 右上角开启「开发人员模式 / Developer mode」。
3. 点「加载解压缩的扩展 / Load unpacked」，选择 `D:\project\outer\leetcode_plugin` 目录。
4. 安装后点扩展图标 → 「选项 / Options」进入设置页：
   - **LLM Base URL**：默认 `https://api.deepseek.com/v1`（DeepSeek 官方）。若用自建中转请填中转地址，去掉末尾 `/`。
   - **API Key**：DeepSeek 或中转服务的密钥。
   - **模型名**：如 `deepseek-chat`、`deepseek-reasoner`，或自建中转提供的模型名。
   - **启用每日一题提醒**：勾选开启。
   - 点「测试连接」验证配置。
5. 点「保存」。

## 使用

1. 打开任意 leetcode.cn 题目页（如 `https://leetcode.cn/problems/two-sum/`）。
2. 点工具栏扩展图标 → 右侧打开侧栏，显示题目卡片（标题/难度/题面/函数签名）。
3. 在底部输入框提问，例如：
   - 「这题用什么数据结构？」
   - 「暴力解法的复杂度是多少？怎么优化？」
   - 「给个伪代码骨架」（明确要代码时才给完整代码）
4. Enter 发送，Shift+Enter 换行。
5. 切换到其他题目页时，侧栏会自动刷新题目卡片。

## 每日提醒机制

- 每次打开 leetcode.cn 任意页面时，扩展查询今日每日一题状态。
- 若未 AC 且当天尚未提醒过，弹 Windows 系统通知，点击跳转到该题。
- 状态保存在 `chrome.storage.local` 的 `lc_lastRemindDate`（本地时区 `YYYY-MM-DD`），保证每天最多一次。
- 在选项页关闭「启用每日一题提醒」即可禁用。

## 验证（端到端）

1. **加载扩展**：见上文安装。
2. **配置 LLM**：选项页填好 baseURL/key/model，「测试连接」应返回模型回复。
3. **题目共享**：打开 `https://leetcode.cn/problems/two-sum/` → 开侧栏 → 看到「1. 两数之和」卡片+题面+签名。
4. **问答**：问「这题用什么数据结构」→ 应回复哈希表思路（非完整代码）。
5. **每日提醒**：
   - 在 `edge://extensions` 扩展卡片点「检查视图：service worker」打开 DevTools → Application → Storage → Extension storage → Local，删除 `lc_lastRemindDate`。
   - 确保今天的每日一题未答。
   - 刷新 leetcode.cn 任意页面 → 应弹系统通知，标题含今日题目名。
   - 再次刷新 → 不再重复弹。
   - 把 `lc_lastRemindDate` 改成昨天日期，再刷新 → 重新弹一次。
6. **关闭提醒**：选项页取消勾选提醒开关 → 删 `lc_lastRemindDate` → 刷新页面 → 不弹通知。

## 文件结构

```
leetcode_plugin/
  manifest.json
  background.js              service worker：开侧栏、发通知
  content/content.js         注入 leetcode.cn：抓题、检查每日状态
  sidepanel/
    sidepanel.html           侧栏 UI
    sidepanel.js             渲染题目卡片 + 聊天 + LLM 调用
    sidepanel.css
  options/
    options.html             设置页
    options.js
  lib/
    storage.js               chrome.storage.local 封装
    leetcode.js              LeetCode CN GraphQL 封装
  icons/
    icon-16.png  icon-48.png  icon-128.png
```

## 技术说明

- **协议**：OpenAI 兼容 `POST {baseURL}/chat/completions`，DeepSeek 官方接口及绝大多数中转服务均兼容。
- **GraphQL**：直接请求 `https://leetcode.cn/graphql`，content script 同源带 cookie。
- **当前语言**：从 `localStorage.global_lang` 读取，fallback `python3`。
- **共享信息范围**：题目标题/编号/难度/题面/函数签名。**不**抓取用户当前编写的代码。
- **不做的事**：不集成提交/运行，不上商店，不持久化对话历史。

## 已知限制

- 首版未做对话历史持久化，关闭侧栏即清空。
- 题面 HTML 直接转纯文本传给 LLM；侧栏渲染用白名单转义，避免 XSS。
- 图标为简单的蓝底「LC」字样，可自行替换 `icons/` 下的 PNG。
