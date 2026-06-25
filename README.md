# UI Explore Case Agent

面向 QA 的页面自动探索 Agent。通过 Playwright 访问真实 Web / H5 页面，按 DFS 策略探索 UI 状态，记录真实操作路径，并将路径转化为可执行测试用例。

**核心约束：所有步骤必须来自真实页面探索记录。没有探索到的入口、按钮、字段，一律不能出现在 case 里。**

---

## 安装

```bash
npm install
npx playwright install chromium
```

## 运行

```bash
npm run explore -- --config configs/explore.config.json
```

也可以用自定义配置：

```bash
npm run explore -- --config /path/to/my.config.json
```

类型检查：

```bash
npm run typecheck
```

---

## 配置说明

配置文件格式：`explore.config.json`

```json
{
  "target": {
    "type": "web",
    "startUrl": "https://example.com",
    "viewport": {
      "width": 390,
      "height": 844,
      "isMobile": true
    }
  },
  "auth": {
    "storageStatePath": "./auth/storage-state.json"
  },
  "exploration": {
    "maxDepth": 4,
    "maxActions": 100,
    "maxDurationMs": 600000,
    "waitAfterActionMs": 1000,
    "stateStableTimeoutMs": 3000
  },
  "safety": {
    "allowDestructiveActions": false,
    "allowedKeywords": ["发送任务", "搜索"],
    "blockedKeywords": ["删除", "支付", "转账"],
    "dangerKeywords": ["删除", "支付", "logout"]
  },
  "testData": {
    "defaultText": "UI Explore Agent 测试输入",
    "defaultNumber": "123",
    "defaultEmail": "qa-test@example.com"
  },
  "output": {
    "dir": "./explore-output",
    "markdown": true,
    "json": true,
    "screenshots": true
  }
}
```

**配置项说明**

| 字段 | 说明 | 默认值 |
|---|---|---|
| `target.startUrl` | 探索起始 URL | 必填 |
| `target.viewport.isMobile` | 是否模拟移动端 | `false` |
| `auth.storageStatePath` | Playwright storageState 路径，留空则不加载 | `""` |
| `exploration.maxDepth` | DFS 最大深度 | `3` |
| `exploration.maxActions` | 最多执行动作数 | `50` |
| `exploration.maxDurationMs` | 最大探索时长（毫秒） | `120000` |
| `safety.allowDestructiveActions` | 是否关闭安全过滤（不推荐） | `false` |
| `safety.allowedKeywords` | 即使包含危险词也允许执行的关键词白名单 | `[]` |
| `safety.blockedKeywords` | 额外封锁的关键词 | `[]` |

---

## 输出文件

运行后会在 `output.dir` 目录生成：

| 文件 | 用途 |
|---|---|
| `testcases.md` | 给 QA 阅读和评审 |
| `testcases.json` | 给平台、自动化框架或其他 Agent 消费 |
| `exploration-report.md` | 探索过程摘要报告 |
| `state-graph.json` | 状态图，可用于后续可视化 |
| `issues.json` | 发现的异常（console error、HTTP 4xx/5xx 等） |
| `risk-actions.json` | 被安全策略拦截的高风险动作，需人工确认 |
| `raw-actions.json` | 完整探索记录，方便追溯 |
| `screenshots/` | 截图证据 |

---

## 安全策略

默认开启安全限制（`allowDestructiveActions: false`）：

- 命中 `blockedKeywords` 或 `dangerKeywords` 的动作不会被执行
- 如果动作文本命中 `allowedKeywords` 则豁免
- 被跳过的动作写入 `risk-actions.json`，在 `testcases.json` 中生成 `risk_pending` 类型 case

默认危险词包括：删除、确认删除、支付、提交、发布、发送、转账、注销、退出登录、清空、审批通过、拒绝、delete、remove、destroy、pay、purchase、transfer、logout、sign out、clear、submit、publish。

---

## MVP 限制

- 只支持 Chromium，不支持 Firefox / WebKit
- 不内置登录流程，需要先保存 `storageState`（可用 Playwright 的 `page.context().storageState()` 手动保存）
- 输出的是 QA 可读 case，不是可直接执行的 Playwright 测试脚本
- 不接入 LLM，完全基于 DOM 和真实执行记录，杜绝 AI 编造步骤
- state hash 基于文本启发式，部分复杂 SPA 可能出现重复探索
- 不覆盖原生 App / Appium / Airtest

---

## 示例输出

见 [`examples/sample-output/`](./examples/sample-output/)。

---

## 目录结构

```text
ui-explore-case-agent/
  src/
    agent/
      explorer.ts         # DFS 探索编排
      case-generator.ts   # 测试用例生成（严禁编造步骤）
      state-manager.ts    # 页面状态采集
      element-collector.ts# 可操作元素识别
      action-executor.ts  # 动作执行
      safety-filter.ts    # 安全过滤器
      reporter.ts         # 报告输出
      error-recorder.ts   # 异常采集
    drivers/
      playwright-driver.ts
    schemas/
      testcase.schema.json
      config.schema.json
    utils/
      hash.ts
      text.ts
      selector.ts
      fs.ts
    types.ts
    config.ts
    cli.ts
  configs/
    explore.config.json
  examples/
    sample-output/
  package.json
  README.md
```
