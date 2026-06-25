# UI 自动探索测试用例

## 探索概要

- 目标页面：https://example.com
- 访问状态数：2
- 执行动作数：1
- 生成测试用例数：1
- 发现异常数：0
- 高风险待确认动作数：0

## TC_001 点击「Learn more」

- 优先级：P1
- 类型：navigation
- 状态：可执行

### 前置条件

1. 用户可访问目标页面: https://example.com

### 操作步骤

1. 点击「Learn more」

### 预期结果

1. 页面进入探索记录中的目标状态
2. 当前 URL: https://www.iana.org/help/example-domains
3. 页面标题: Example Domains
4. 页面可见文本包含: Domains

### 证据

- 来源动作：act_001
- 截图：
  - ./screenshots/state_001.png
  - ./screenshots/state_002.png

### 不确定项

无
