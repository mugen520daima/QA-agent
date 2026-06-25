import type { ActionRecord, ExploreConfig, StateGraph, TestCase } from '../types.js';

export function generateTestCasesFromPaths(
  paths: ActionRecord[][],
  graph: StateGraph,
  config: ExploreConfig,
): TestCase[] {
  const statesById = new Map(graph.states.map((state) => [state.stateId, state]));
  const cases: TestCase[] = [];

  for (const path of paths) {
    if (!path || path.length === 0 || path.some((action) => action.status !== 'success' || !action.executed)) {
      continue;
    }

    const last = path[path.length - 1];
    if (!last?.afterStateId) {
      continue;
    }

    const caseId = `TC_${String(cases.length + 1).padStart(3, '0')}`;
    const hasFill = path.some((action) => action.actionType === 'fill');
    const finalState = statesById.get(last.afterStateId);
    const screenshots = collectScreenshots(path, statesById);

    cases.push({
      caseId,
      title: buildCaseTitle(path),
      priority: 'P1',
      type: hasFill ? 'form' : 'navigation',
      status: 'executable',
      preconditions: [`用户可访问目标页面: ${config.target.startUrl}`],
      testData: path
        .filter((action) => action.actionType === 'fill' && action.inputValue)
        .map((action) => ({
          name: action.targetText,
          value: action.inputValue!,
          sourceActionId: action.actionId,
        })),
      steps: path.map((action, index) => ({
        stepNo: index + 1,
        action: formatAction(action),
        sourceStateId: action.beforeStateId,
        targetStateId: action.afterStateId,
        selector: action.selector,
        actionId: action.actionId,
        inputValue: action.inputValue,
      })),
      expectedResults: buildExpectedResults(finalState),
      evidence: {
        pathIds: path.map((action) => action.actionId),
        screenshots,
      },
      uncertainties: finalState
        ? []
        : [`未能在 stateGraph 中找到最终状态 ${last.afterStateId}，请检查 raw-actions.json 和 state-graph.json。`],
    });
  }

  return cases;
}

export function generateRiskPendingCases(riskActions: ActionRecord[], config: ExploreConfig): TestCase[] {
  return riskActions
    .filter((action) => action.status === 'skipped' && action.riskLevel === 'danger')
    .map((action, index) => ({
      caseId: `RISK_${String(index + 1).padStart(3, '0')}`,
      title: `待人工确认：${action.targetText}`,
      priority: 'P2' as const,
      type: 'risk_pending' as const,
      status: 'pending_manual_confirmation' as const,
      preconditions: [`用户可访问目标页面: ${config.target.startUrl}`],
      testData: [],
      steps: [
        {
          stepNo: 1,
          action: `人工确认后再决定是否执行「${action.targetText}」`,
          sourceStateId: action.beforeStateId,
          targetStateId: action.afterStateId,
          selector: action.selector,
          actionId: action.actionId,
        },
      ],
      expectedResults: ['该动作被安全策略拦截，未在自动探索中执行。'],
      evidence: {
        pathIds: [action.actionId],
        screenshots: [],
      },
      uncertainties: [action.skipReason ?? '高风险动作未执行，需要人工确认业务影响。'],
    }));
}

function collectScreenshots(path: ActionRecord[], statesById: Map<string, { screenshotPath?: string }>): string[] {
  const screenshots = new Set<string>();
  for (const action of path) {
    const before = statesById.get(action.beforeStateId)?.screenshotPath;
    const after = action.afterStateId ? statesById.get(action.afterStateId)?.screenshotPath : undefined;
    if (before) {
      screenshots.add(before);
    }
    if (after) {
      screenshots.add(after);
    }
  }
  return Array.from(screenshots);
}

function buildExpectedResults(finalState: { url: string; title: string; visibleText: string[] } | undefined): string[] {
  if (!finalState) {
    return ['页面进入探索记录中的目标状态。'];
  }
  const expected = ['页面进入探索记录中的目标状态', `当前 URL: ${finalState.url}`];
  if (finalState.title) {
    expected.push(`页面标题: ${finalState.title}`);
  }
  const firstText = finalState.visibleText.find(Boolean);
  if (firstText) {
    expected.push(`页面可见文本包含: ${firstText}`);
  }
  return expected;
}

function formatAction(action: ActionRecord): string {
  switch (action.actionType) {
    case 'click':
      return `点击「${action.targetText}」`;
    case 'fill':
      return `在「${action.targetText}」中输入「${action.inputValue ?? ''}」`;
    case 'select':
      return `选择「${action.targetText}」`;
    case 'check':
      return `勾选「${action.targetText}」`;
    case 'uncheck':
      return `取消勾选「${action.targetText}」`;
    case 'press':
      return `在「${action.targetText}」上按 Enter`;
    case 'back':
      return '返回上一页';
    case 'closeDialog':
      return `关闭弹窗「${action.targetText}」`;
    default:
      return `操作「${action.targetText}」`;
  }
}

function buildCaseTitle(path: ActionRecord[]): string {
  const labels = path.map((action) => action.targetText).filter(Boolean);
  if (labels.length === 1) {
    return formatAction(path[0]);
  }
  if (labels.length === 2) {
    return `${labels[0]} → ${labels[1]}`;
  }
  return `${labels[0]} → … → ${labels[labels.length - 1]}`;
}
