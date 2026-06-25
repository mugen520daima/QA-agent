import type { Page } from 'playwright';
import type { IssueRecord, IssueSeverity, IssueType } from '../types.js';

export class ErrorRecorder {
  private readonly issues: IssueRecord[] = [];
  private currentStateId?: string;
  private currentActionId?: string;
  private issueCounter = 0;

  attach(page: Page): void {
    page.on('console', (message) => {
      if (message.type() !== 'error' && message.type() !== 'warning') {
        return;
      }
      this.record({
        type: message.type() === 'error' ? 'console_error' : 'console_warning',
        severity: message.type() === 'error' ? 'medium' : 'low',
        message: message.text(),
        url: page.url(),
      });
    });

    page.on('pageerror', (error) => {
      this.record({
        type: 'page_error',
        severity: 'high',
        message: error.message,
        url: page.url(),
      });
    });

    page.on('requestfailed', (request) => {
      this.record({
        type: 'request_failed',
        severity: 'medium',
        message: request.failure()?.errorText ?? 'Request failed',
        url: request.url(),
      });
    });

    page.on('response', (response) => {
      if (response.status() < 400) {
        return;
      }
      this.record({
        type: 'http_error',
        severity: response.status() >= 500 ? 'high' : 'medium',
        message: `HTTP ${response.status()} ${response.statusText()}`,
        url: response.url(),
        status: response.status(),
      });
    });
  }

  setContext(stateId?: string, actionId?: string): void {
    this.currentStateId = stateId;
    this.currentActionId = actionId;
  }

  record(input: {
    type: IssueType;
    severity: IssueSeverity;
    message: string;
    url?: string;
    status?: number;
    stateId?: string;
    actionId?: string;
    screenshotPath?: string;
  }): IssueRecord {
    const issue: IssueRecord = {
      issueId: this.nextIssueId(),
      type: input.type,
      severity: input.severity,
      stateId: input.stateId ?? this.currentStateId,
      actionId: input.actionId ?? this.currentActionId,
      message: input.message,
      url: input.url,
      status: input.status,
      screenshotPath: input.screenshotPath,
      timestamp: new Date().toISOString(),
    };
    this.issues.push(issue);
    return issue;
  }

  getIssues(): IssueRecord[] {
    return [...this.issues];
  }

  private nextIssueId(): string {
    this.issueCounter += 1;
    return `issue_${String(this.issueCounter).padStart(3, '0')}`;
  }
}
