import type { Page } from 'playwright';
import type { ActionRecord, ExploreAction, ExploreConfig, InteractiveElement } from '../types.js';
import { includesAny } from '../utils/text.js';

export class ActionExecutor {
  constructor(
    private readonly page: Page,
    private readonly config: ExploreConfig,
  ) {}

  async execute(action: ExploreAction): Promise<ActionRecord> {
    const start = Date.now();
    const record: ActionRecord = {
      actionId: action.actionId,
      actionType: action.actionType,
      targetText: action.targetText,
      selector: action.selector,
      inputValue: action.inputValue,
      beforeStateId: action.beforeStateId,
      afterStateId: undefined,
      elementId: action.elementId,
      elementType: action.elementType,
      riskLevel: action.riskLevel,
      executed: true,
      status: 'failed',
      durationMs: 0,
      depth: action.depth,
      timestamp: new Date().toISOString(),
    };

    try {
      await this.dispatchAction(action);
      record.status = 'success';
    } catch (error) {
      record.error = error instanceof Error ? error.message : String(error);
      record.status = 'failed';
    }

    record.durationMs = Date.now() - start;
    return record;
  }

  recordSkip(action: ExploreAction): ActionRecord {
    return {
      actionId: action.actionId,
      actionType: action.actionType,
      targetText: action.targetText,
      selector: action.selector,
      beforeStateId: action.beforeStateId,
      elementId: action.elementId,
      elementType: action.elementType,
      riskLevel: 'danger',
      executed: false,
      status: 'skipped',
      skipReason: action.skipReason,
      matchedKeyword: action.matchedKeyword,
      durationMs: 0,
      depth: action.depth,
      timestamp: new Date().toISOString(),
    };
  }

  resolveInputValue(element: InteractiveElement): string {
    const searchTarget = `${element.text} ${element.ariaLabel} ${element.placeholder} ${element.name ?? ''} ${element.inputType ?? ''}`.toLowerCase();
    if (element.inputType === 'email' || includesAny(searchTarget, ['email', 'mail'])) {
      return this.config.testData.defaultEmail;
    }
    if (element.inputType === 'number' || element.inputType === 'tel' || includesAny(searchTarget, ['number', 'count', 'amount', '金额', '数量', '次数'])) {
      return this.config.testData.defaultNumber;
    }
    return this.config.testData.defaultText;
  }

  private async dispatchAction(action: ExploreAction): Promise<void> {
    const timeout = this.config.exploration.stateStableTimeoutMs;
    const locator = this.page.locator(action.selector).first();

    switch (action.actionType) {
      case 'click': {
        await locator.click({ timeout });
        break;
      }
      case 'fill': {
        await locator.fill(action.inputValue ?? '', { timeout });
        break;
      }
      case 'select': {
        const options = await locator.locator('option').all();
        const firstValue = await options.at(0)?.getAttribute('value').catch(() => null);
        await locator.selectOption(firstValue ?? { index: 0 }, { timeout });
        break;
      }
      case 'check': {
        await locator.check({ timeout });
        break;
      }
      case 'uncheck': {
        await locator.uncheck({ timeout });
        break;
      }
      case 'press': {
        await locator.press('Enter', { timeout });
        break;
      }
      case 'back': {
        await this.page.goBack({ timeout });
        break;
      }
      case 'closeDialog': {
        const closeLocator = this.page
          .locator(
            '[role="dialog"] button[aria-label], dialog button[aria-label="close"], dialog button[aria-label="关闭"], .modal .close, .ant-modal-close',
          )
          .first();
        const closeVisible = await closeLocator.isVisible().catch(() => false);
        if (closeVisible) {
          await closeLocator.click({ timeout });
        } else {
          await this.page.keyboard.press('Escape');
        }
        break;
      }
    }
  }
}
