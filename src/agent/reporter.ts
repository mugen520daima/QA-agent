import path from 'node:path';
import type { ExplorationResult, TestCasesOutput } from '../types.js';
import { ensureDir, writeJson, writeText } from '../utils/fs.js';
import { generateRiskPendingCases } from './case-generator.js';

export class Reporter {
  async writeAll(result: ExplorationResult): Promise<void> {
    await ensureDir(result.config.output.dir);

    const riskPendingCases = generateRiskPendingCases(result.rawActions, result.config);
    const allCases = [...result.testCases, ...riskPendingCases];
    const output: TestCasesOutput = {
      meta: {
        agent: 'UI Explore Case Agent',
        version: '1.0.0',
        targetUrl: result.config.target.startUrl,
        generatedAt: result.endedAt,
        maxDepth: result.config.exploration.maxDepth,
        maxActions: result.config.exploration.maxActions,
      },
      summary: {
        ...result.summary,
        testCasesGenerated: allCases.length,
      },
      testCases: allCases,
      issues: result.issues,
      stateGraph: result.stateGraph,
    };

    if (result.config.output.json) {
      await writeJson(path.join(result.config.output.dir, 'testcases.json'), output);
    }
    if (result.config.output.markdown) {
      await writeText(path.join(result.config.output.dir, 'testcases.md'), renderTestCasesMarkdown(output));
    }

    await writeText(path.join(result.config.output.dir, 'exploration-report.md'), renderExplorationReport(result, output));
    await writeJson(path.join(result.config.output.dir, 'state-graph.json'), result.stateGraph);
    await writeJson(path.join(result.config.output.dir, 'issues.json'), result.issues);
    await writeJson(path.join(result.config.output.dir, 'risk-actions.json'), result.riskActions);
    await writeJson(path.join(result.config.output.dir, 'raw-actions.json'), result.rawActions);
  }
}

function renderTestCasesMarkdown(output: TestCasesOutput): string {
  const lines: string[] = [];
  lines.push('# UI 自动探索测试用例');
  lines.push('');
  lines.push('## 探索概要');
  lines.push('');
  lines.push(`- 目标页面：${output.meta.targetUrl}`);
  lines.push(`- 访问状态数：${output.summary.statesVisited}`);
  lines.push(`- 执行动作数：${output.summary.actionsExecuted}`);
  lines.push(`- 生成测试用例数：${output.summary.testCasesGenerated}`);
  lines.push(`- 发现异常数：${output.summary.issuesFound}`);
  lines.push(`- 高风险待确认动作数：${output.summary.riskPendingActions}`);
  lines.push('');

  for (const testCase of output.testCases) {
    lines.push(`## ${testCase.caseId} ${testCase.title}`);
    lines.push('');
    lines.push(`- 优先级：${testCase.priority}`);
    lines.push(`- 类型：${testCase.type}`);
    lines.push(`- 状态：${statusText(testCase.status)}`);
    lines.push('');
    lines.push('### 前置条件');
    lines.push('');
    testCase.preconditions.forEach((item, index) => lines.push(`${index + 1}. ${item}`));
    lines.push('');
    if (testCase.testData.length > 0) {
      lines.push('### 测试数据');
      lines.push('');
      testCase.testData.forEach((item) => lines.push(`- ${item.name}：${item.value}（来源动作：${item.sourceActionId}）`));
      lines.push('');
    }
    lines.push('### 操作步骤');
    lines.push('');
    testCase.steps.forEach((step) => lines.push(`${step.stepNo}. ${step.action}`));
    lines.push('');
    lines.push('### 预期结果');
    lines.push('');
    testCase.expectedResults.forEach((item, index) => lines.push(`${index + 1}. ${item}`));
    lines.push('');
    lines.push('### 证据');
    lines.push('');
    lines.push(`- 来源动作：${testCase.evidence.pathIds.join(', ') || '无'}`);
    lines.push('- 截图：');
    if (testCase.evidence.screenshots.length > 0) {
      testCase.evidence.screenshots.forEach((screenshot) => lines.push(`  - ${screenshot}`));
    } else {
      lines.push('  - 无');
    }
    lines.push('');
    lines.push('### 不确定项');
    lines.push('');
    if (testCase.uncertainties.length > 0) {
      testCase.uncertainties.forEach((item) => lines.push(`- ${item}`));
    } else {
      lines.push('无');
    }
    lines.push('');
  }

  if (output.issues.length > 0) {
    lines.push('## 异常发现');
    lines.push('');
    for (const issue of output.issues) {
      lines.push(`- ${issue.issueId} [${issue.severity}] ${issue.type}: ${issue.message}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

function renderExplorationReport(result: ExplorationResult, output: TestCasesOutput): string {
  const durationMs = new Date(result.endedAt).getTime() - new Date(result.startedAt).getTime();
  const urls = Array.from(new Set(result.states.map((state) => state.url))).slice(0, 50);
  const lines: string[] = [];
  lines.push('# UI Explore Case Agent 探索报告');
  lines.push('');
  lines.push('## 基本信息');
  lines.push('');
  lines.push(`- Agent：${output.meta.agent}`);
  lines.push(`- 版本：${output.meta.version}`);
  lines.push(`- 目标页面：${output.meta.targetUrl}`);
  lines.push(`- 开始时间：${result.startedAt}`);
  lines.push(`- 结束时间：${result.endedAt}`);
  lines.push(`- 耗时：${durationMs}ms`);
  lines.push(`- 最大深度：${result.config.exploration.maxDepth}`);
  lines.push(`- 最大动作数：${result.config.exploration.maxActions}`);
  lines.push('');
  lines.push('## 汇总');
  lines.push('');
  lines.push(`- 状态数：${output.summary.statesVisited}`);
  lines.push(`- 成功动作数：${output.summary.actionsExecuted}`);
  lines.push(`- 原始动作记录数：${result.rawActions.length}`);
  lines.push(`- 测试用例数：${output.summary.testCasesGenerated}`);
  lines.push(`- 异常数：${output.summary.issuesFound}`);
  lines.push(`- 高风险待确认动作数：${output.summary.riskPendingActions}`);
  lines.push('');
  lines.push('## 访问过的 URL');
  lines.push('');
  urls.forEach((url) => lines.push(`- ${url}`));
  lines.push('');
  lines.push('## 输出文件');
  lines.push('');
  lines.push('- testcases.md');
  lines.push('- testcases.json');
  lines.push('- state-graph.json');
  lines.push('- issues.json');
  lines.push('- risk-actions.json');
  lines.push('- raw-actions.json');
  lines.push('- screenshots/');
  lines.push('');
  lines.push('## 生成约束');
  lines.push('');
  lines.push('所有正常测试用例均来自 raw-actions.json 中真实执行成功的 action path；未执行、失败或高风险跳过动作不会被写成正常可执行 case。');
  return lines.join('\n');
}

function statusText(status: string): string {
  switch (status) {
    case 'executable':
      return '可执行';
    case 'blocked':
      return '阻塞';
    case 'pending_manual_confirmation':
      return '待人工确认';
    default:
      return status;
  }
}
