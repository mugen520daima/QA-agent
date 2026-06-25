import type { ExploreAction, ExploreConfig, InteractiveElement, RiskActionRecord, RiskLevel } from '../types.js';
import { includesAny } from '../utils/text.js';

export class SafetyFilter {
  private readonly riskActions: RiskActionRecord[] = [];

  constructor(private readonly config: ExploreConfig) {}

  classify(elements: InteractiveElement[], stateId: string, url: string): {
    allowed: ExploreAction[];
    skipped: ExploreAction[];
  } {
    const allowed: ExploreAction[] = [];
    const skipped: ExploreAction[] = [];
    for (const element of elements) {
      const action = this.elementToAction(element);
      const verdict = this.evaluate(element, action.actionId, stateId, url);
      if (verdict.allowed) {
        action.riskLevel = 'safe';
        allowed.push(action);
      } else {
        action.riskLevel = 'danger';
        action.skipReason = verdict.skipReason;
        action.matchedKeyword = verdict.matchedKeyword;
        skipped.push(action);
      }
    }
    return { allowed, skipped };
  }

  getRiskActions(): RiskActionRecord[] {
    return [...this.riskActions];
  }

  private evaluate(
    element: InteractiveElement,
    actionId: string,
    stateId: string,
    url: string,
  ): { allowed: boolean; skipReason?: string; matchedKeyword?: string } {
    if (this.config.safety.allowDestructiveActions) {
      return { allowed: true };
    }

    const searchTarget = [element.text, element.ariaLabel, element.placeholder, element.selector, element.href ?? '']
      .join(' ');

    const matchedAllowed = includesAny(searchTarget, this.config.safety.allowedKeywords);
    if (matchedAllowed) {
      return { allowed: true };
    }

    const allDangerKeywords = Array.from(
      new Set([...this.config.safety.blockedKeywords, ...this.config.safety.dangerKeywords]),
    );
    const matchedDanger = includesAny(searchTarget, allDangerKeywords);
    if (matchedDanger) {
      const skipReason = `Matched danger keyword: ${matchedDanger}`;
      this.riskActions.push({
        actionId,
        actionType: element.actionType,
        targetText: element.text,
        selector: element.selector,
        riskLevel: 'danger',
        executed: false,
        skipReason,
        matchedKeyword: matchedDanger,
        stateId,
        url,
        timestamp: new Date().toISOString(),
      });
      return { allowed: false, skipReason, matchedKeyword: matchedDanger };
    }

    return { allowed: true };
  }

  private actionCounter = 0;

  private elementToAction(element: InteractiveElement): ExploreAction {
    this.actionCounter += 1;
    const actionId = `act_${String(this.actionCounter).padStart(3, '0')}`;
    return {
      actionId,
      actionType: element.actionType,
      targetText: element.text,
      selector: element.selector,
      beforeStateId: '',
      elementId: element.elementId,
      elementType: element.type,
      riskLevel: 'safe' as RiskLevel,
      depth: 0,
    };
  }
}
