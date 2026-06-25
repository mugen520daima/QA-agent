# UI Explore Case Agent 探索报告

## 基本信息

- Agent：UI Explore Case Agent
- 版本：1.0.0
- 目标页面：https://example.com
- 开始时间：2026-06-22T11:44:35.387Z
- 结束时间：2026-06-22T11:44:44.549Z
- 耗时：9162ms
- 最大深度：1
- 最大动作数：5

## 汇总

- 状态数：2
- 成功动作数：1
- 原始动作记录数：1
- 测试用例数：1
- 异常数：0
- 高风险待确认动作数：0

## 访问过的 URL

- https://example.com/
- https://www.iana.org/help/example-domains

## 输出文件

- testcases.md
- testcases.json
- state-graph.json
- issues.json
- risk-actions.json
- raw-actions.json
- screenshots/

## 生成约束

所有正常测试用例均来自 raw-actions.json 中真实执行成功的 action path；未执行、失败或高风险跳过动作不会被写成正常可执行 case。
