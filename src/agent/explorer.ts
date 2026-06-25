import type { ActionRecord, ExploreAction, ExploreConfig, ExplorationResult, PageState, StateGraph, TransitionRecord } from '../types.js';
import type { PlaywrightDriver } from '../drivers/playwright-driver.js';
import { StateManager } from './state-manager.js';
import { SafetyFilter } from './safety-filter.js';
import { ActionExecutor } from './action-executor.js';
import { ErrorRecorder } from './error-recorder.js';
import { generateTestCasesFromPaths } from './case-generator.js';

type ActionPath = Array<{ action: ExploreAction; afterState: PageState }>;

const NAV_KEYWORDS = ['详情', '设置', '查看', '进入', '下一步', '首页', 'home', 'detail', 'setting', 'next', 'prev', 'back'];

function sortActions(actions: ExploreAction[]): ExploreAction[] {
  return [...actions].sort((a, b) => {
    const aIsNav = NAV_KEYWORDS.some((keyword) => a.targetText.toLowerCase().includes(keyword.toLowerCase()));
    const bIsNav = NAV_KEYWORDS.some((keyword) => b.targetText.toLowerCase().includes(keyword.toLowerCase()));
    if (aIsNav && !bIsNav) {
      return -1;
    }
    if (!aIsNav && bIsNav) {
      return 1;
    }
    const fillLast = (action: ExploreAction): number => (['fill', 'select', 'check', 'uncheck'] as ExploreAction['actionType'][]).includes(action.actionType) ? 1 : 0;
    return fillLast(a) - fillLast(b);
  });
}

export class Explorer {
  private readonly stateManager: StateManager;
  private readonly safetyFilter: SafetyFilter;
  private readonly errorRecorder: ErrorRecorder;
  private executor?: ActionExecutor;

  private readonly rawActions: ActionRecord[] = [];
  private readonly allStates = new Map<string, PageState>();
  private readonly seenHashes = new Map<string, number>();
  private readonly transitions: TransitionRecord[] = [];
  private readonly successfulPaths: ActionRecord[][] = [];
  private transitionCounter = 0;
  private startTime = 0;

  constructor(
    private readonly config: ExploreConfig,
    private readonly driver: PlaywrightDriver,
  ) {
    this.stateManager = new StateManager(config);
    this.safetyFilter = new SafetyFilter(config);
    this.errorRecorder = new ErrorRecorder();
  }

  async run(): Promise<ExplorationResult> {
    const startedAt = new Date().toISOString();
    this.startTime = Date.now();
    const page = this.driver.getPage();
    this.errorRecorder.attach(page);
    this.executor = new ActionExecutor(page, this.config);

    await this.driver.gotoStart();
    const rootState = await this.stateManager.collect(page);
    this.allStates.set(rootState.stateId, rootState);
    this.seenHashes.set(rootState.stateHash, 0);

    await this.exploreNode(rootState, [], 0);

    const endedAt = new Date().toISOString();
    const riskActions = this.safetyFilter.getRiskActions();
    const stateGraph: StateGraph = {
      states: Array.from(this.allStates.values()),
      transitions: this.transitions,
    };
    const issues = this.errorRecorder.getIssues();
    const executed = this.rawActions.filter((a) => a.status === 'success').length;
    const testCases = generateTestCasesFromPaths(this.successfulPaths, stateGraph, this.config);
    const summary = {
      statesVisited: this.allStates.size,
      actionsExecuted: executed,
      testCasesGenerated: testCases.length,
      issuesFound: issues.length,
      riskPendingActions: riskActions.length,
    };

    return {
      config: this.config,
      startedAt,
      endedAt,
      states: Array.from(this.allStates.values()),
      rawActions: this.rawActions,
      riskActions,
      issues,
      stateGraph,
      successfulPaths: this.successfulPaths,
      testCases,
      summary,
    };
  }

  private hasCapacity(): boolean {
    const elapsed = Date.now() - this.startTime;
    if (elapsed >= this.config.exploration.maxDurationMs) {
      return false;
    }
    const executed = this.rawActions.filter((a) => a.executed).length;
    return executed < this.config.exploration.maxActions;
  }

  private async restorePath(path: ActionPath): Promise<boolean> {
    try {
      await this.driver.gotoStart();
      await this.driver.waitForStable();
      for (const step of path) {
        const restoreAction: ExploreAction = {
          ...step.action,
          actionId: `restore_${step.action.actionId}`,
        };
        const page = this.driver.getPage();
        this.executor = new ActionExecutor(page, this.config);
        const record = await this.executor.execute(restoreAction);
        if (record.status !== 'success') {
          return false;
        }
        await this.driver.waitForStable();
      }
      return true;
    } catch {
      return false;
    }
  }

  private async exploreNode(state: PageState, parentPath: ActionPath, depth: number): Promise<void> {
    if (depth >= this.config.exploration.maxDepth) {
      return;
    }
    if (!this.hasCapacity()) {
      return;
    }
    this.errorRecorder.setContext(state.stateId);

    const { allowed, skipped } = this.safetyFilter.classify(state.interactiveElements, state.stateId, state.url);

    for (const skippedAction of skipped) {
      skippedAction.beforeStateId = state.stateId;
      skippedAction.depth = depth;
      this.rawActions.push(this.executor!.recordSkip(skippedAction));
    }

    const sorted = sortActions(allowed);
    const triedActionIds = new Set<string>();

    for (const action of sorted) {
      if (!this.hasCapacity()) {
        break;
      }
      const dedupKey = `${action.actionType}|${action.selector}|${action.inputValue ?? ''}`;
      if (triedActionIds.has(dedupKey)) {
        continue;
      }
      triedActionIds.add(dedupKey);
      action.beforeStateId = state.stateId;
      action.depth = depth;

      if (action.actionType === 'fill') {
        const el = state.interactiveElements.find((e) => e.selector === action.selector);
        if (el) {
          action.inputValue = this.executor!.resolveInputValue(el);
        }
      }

      const restored = await this.restorePath(parentPath);
      if (!restored) {
        this.errorRecorder.record({
          type: 'restore_error',
          severity: 'medium',
          message: `Failed to restore parent path before executing ${action.actionId}`,
          stateId: state.stateId,
          actionId: action.actionId,
        });
        continue;
      }

      this.errorRecorder.setContext(state.stateId, action.actionId);
      const page = this.driver.getPage();
      this.executor = new ActionExecutor(page, this.config);
      const record = await this.executor.execute(action);

      if (record.status === 'success') {
        await this.driver.waitForStable();
        const nextState = await this.stateManager.collect(page);

        record.afterStateId = nextState.stateId;
        this.allStates.set(nextState.stateId, nextState);

        const transitionId = `tr_${String(++this.transitionCounter).padStart(3, '0')}`;
        this.transitions.push({
          transitionId,
          fromStateId: state.stateId,
          toStateId: nextState.stateId,
          actionId: record.actionId,
          actionType: record.actionType,
          targetText: record.targetText,
          selector: record.selector,
          status: 'success',
          timestamp: new Date().toISOString(),
        });

        this.rawActions.push(record);
        const currentPath: ActionPath = [...parentPath, { action, afterState: nextState }];

        const minDepth = this.seenHashes.get(nextState.stateHash);
        const isNewOrShallower = minDepth === undefined || depth + 1 < minDepth;
        if (isNewOrShallower) {
          this.seenHashes.set(nextState.stateHash, depth + 1);
          const currentRawPath = currentPath.map((step) => {
            const raw = this.rawActions.find((r) => r.actionId === step.action.actionId);
            return raw!;
          }).filter(Boolean);
          this.successfulPaths.push(currentRawPath);
          await this.exploreNode(nextState, currentPath, depth + 1);
        }
      } else {
        this.rawActions.push(record);
        if (record.error) {
          this.errorRecorder.record({
            type: 'action_error',
            severity: 'medium',
            message: record.error,
            stateId: state.stateId,
            actionId: record.actionId,
          });
        }
      }
    }
  }
}
