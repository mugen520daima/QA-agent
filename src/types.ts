export type TargetType = 'web' | 'h5' | 'electron-webview';

export type ElementType =
  | 'button'
  | 'link'
  | 'input'
  | 'textarea'
  | 'select'
  | 'checkbox'
  | 'radio'
  | 'tab'
  | 'menuitem'
  | 'clickable-icon'
  | 'unknown-clickable';

export type ActionType =
  | 'click'
  | 'fill'
  | 'select'
  | 'check'
  | 'uncheck'
  | 'press'
  | 'back'
  | 'closeDialog';

export type RiskLevel = 'safe' | 'danger';

export type ActionStatus = 'success' | 'failed' | 'skipped' | 'restore_failed';

export type IssueType =
  | 'console_error'
  | 'console_warning'
  | 'page_error'
  | 'request_failed'
  | 'http_error'
  | 'action_error'
  | 'restore_error'
  | 'timeout'
  | 'white_screen'
  | 'unknown';

export type IssueSeverity = 'low' | 'medium' | 'high';

export interface ViewportConfig {
  width: number;
  height: number;
  isMobile: boolean;
}

export interface ExploreConfig {
  target: {
    type: TargetType;
    startUrl: string;
    viewport: ViewportConfig;
  };
  auth: {
    storageStatePath?: string;
  };
  exploration: {
    maxDepth: number;
    maxActions: number;
    maxDurationMs: number;
    waitAfterActionMs: number;
    stateStableTimeoutMs: number;
  };
  safety: {
    allowDestructiveActions: boolean;
    allowedKeywords: string[];
    blockedKeywords: string[];
    dangerKeywords: string[];
  };
  testData: {
    defaultText: string;
    defaultNumber: string;
    defaultEmail: string;
  };
  output: {
    dir: string;
    markdown: boolean;
    json: boolean;
    screenshots: boolean;
  };
  runtime: {
    configPath: string;
    projectRoot: string;
    startedAt: string;
  };
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface InteractiveElement {
  elementId: string;
  type: ElementType;
  text: string;
  ariaLabel: string;
  placeholder: string;
  selector: string;
  tagName: string;
  role: string;
  href?: string;
  name?: string;
  inputType?: string;
  isVisible: boolean;
  isEnabled: boolean;
  boundingBox?: BoundingBox;
  riskLevel: RiskLevel;
  actionType: ActionType;
}

export interface PageState {
  stateId: string;
  url: string;
  title: string;
  visibleText: string[];
  interactiveElements: InteractiveElement[];
  screenshotPath?: string;
  stateHash: string;
  dialogText?: string;
  createdAt: string;
}

export interface ExploreAction {
  actionId: string;
  actionType: ActionType;
  targetText: string;
  selector: string;
  inputValue?: string;
  beforeStateId: string;
  afterStateId?: string;
  elementId?: string;
  elementType?: ElementType;
  riskLevel: RiskLevel;
  skipReason?: string;
  matchedKeyword?: string;
  depth: number;
}

export interface ActionRecord {
  actionId: string;
  actionType: ActionType;
  targetText: string;
  selector: string;
  inputValue?: string;
  beforeStateId: string;
  afterStateId?: string;
  elementId?: string;
  elementType?: ElementType;
  riskLevel: RiskLevel;
  executed: boolean;
  status: ActionStatus;
  skipReason?: string;
  matchedKeyword?: string;
  error?: string;
  durationMs: number;
  depth: number;
  timestamp: string;
}

export interface TransitionRecord {
  transitionId: string;
  fromStateId: string;
  toStateId: string;
  actionId: string;
  actionType: ActionType;
  targetText: string;
  selector: string;
  status: ActionStatus;
  timestamp: string;
}

export interface IssueRecord {
  issueId: string;
  type: IssueType;
  severity: IssueSeverity;
  stateId?: string;
  actionId?: string;
  message: string;
  url?: string;
  status?: number;
  screenshotPath?: string;
  timestamp: string;
}

export interface RiskActionRecord {
  actionId: string;
  actionType: ActionType;
  targetText: string;
  selector: string;
  riskLevel: RiskLevel;
  executed: false;
  skipReason: string;
  matchedKeyword?: string;
  stateId: string;
  url: string;
  timestamp: string;
}

export interface StateGraph {
  states: PageState[];
  transitions: TransitionRecord[];
}

export type TestCaseType = 'normal' | 'exception' | 'navigation' | 'form' | 'risk_pending';

export type TestCaseStatus = 'executable' | 'blocked' | 'pending_manual_confirmation';

export interface TestCaseStep {
  stepNo: number;
  action: string;
  sourceStateId: string;
  targetStateId?: string;
  selector: string;
  actionId: string;
  inputValue?: string;
}

export interface TestCase {
  caseId: string;
  title: string;
  priority: 'P0' | 'P1' | 'P2' | 'P3';
  type: TestCaseType;
  status: TestCaseStatus;
  preconditions: string[];
  testData: Array<{ name: string; value: string; sourceActionId: string }>;
  steps: TestCaseStep[];
  expectedResults: string[];
  evidence: {
    pathIds: string[];
    screenshots: string[];
  };
  uncertainties: string[];
}

export interface TestCasesOutput {
  meta: {
    agent: 'UI Explore Case Agent';
    version: string;
    targetUrl: string;
    generatedAt: string;
    maxDepth: number;
    maxActions: number;
  };
  summary: {
    statesVisited: number;
    actionsExecuted: number;
    testCasesGenerated: number;
    issuesFound: number;
    riskPendingActions: number;
  };
  testCases: TestCase[];
  issues: IssueRecord[];
  stateGraph: StateGraph;
}

export interface ExplorationResult {
  config: ExploreConfig;
  startedAt: string;
  endedAt: string;
  states: PageState[];
  rawActions: ActionRecord[];
  riskActions: RiskActionRecord[];
  issues: IssueRecord[];
  stateGraph: StateGraph;
  successfulPaths: ActionRecord[][];
  testCases: TestCase[];
  summary: TestCasesOutput['summary'];
}
