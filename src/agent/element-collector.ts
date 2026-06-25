import type { Page } from 'playwright';
import type { ActionType, ElementType, InteractiveElement } from '../types.js';
import { safeLabel } from '../utils/text.js';

interface RawElement {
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
  boundingBox?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  actionType: ActionType;
}

const ELEMENT_COLLECTOR_SCRIPT = String.raw`
(() => {
  const candidateSelector = [
    'button',
    'a[href]',
    'input:not([type="hidden"])',
    'textarea',
    'select',
    '[role="button"]',
    '[role="link"]',
    '[role="tab"]',
    '[role="menuitem"]',
    '[onclick]',
    '[aria-label]',
    '[title]',
    '[data-testid]',
    '[data-test]',
    '[class*="icon"]',
    '[class*="btn"]',
    '[class*="button"]'
  ].join(',');

  const cssEscape = (value) => {
    if (window.CSS && window.CSS.escape) {
      return window.CSS.escape(value);
    }
    return String(value).replace(/[^a-zA-Z0-9_-]/g, '\\$&');
  };

  const quote = (value) => String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"');

  const isUnique = (selector, element) => {
    try {
      const matches = Array.from(document.querySelectorAll(selector));
      return matches.length === 1 && matches[0] === element;
    } catch {
      return false;
    }
  };

  const cssPath = (element) => {
    const parts = [];
    let current = element;
    while (current && current.nodeType === Node.ELEMENT_NODE && current !== document.documentElement) {
      const tagName = current.tagName.toLowerCase();
      if (current.id) {
        parts.unshift(tagName + '#' + cssEscape(current.id));
        break;
      }
      const parent = current.parentElement;
      if (!parent) {
        parts.unshift(tagName);
        break;
      }
      const siblings = Array.from(parent.children).filter((child) => child.tagName === current.tagName);
      const index = siblings.indexOf(current) + 1;
      parts.unshift(tagName + ':nth-of-type(' + index + ')');
      current = parent;
    }
    return parts.join(' > ');
  };

  const selectorFor = (element) => {
    const tagName = element.tagName.toLowerCase();
    const preferredAttributes = ['data-testid', 'data-test', 'data-qa', 'id', 'name', 'aria-label', 'placeholder', 'title'];
    for (const attribute of preferredAttributes) {
      const value = element.getAttribute(attribute);
      if (!value) {
        continue;
      }
      const selector = attribute === 'id' ? '#' + cssEscape(value) : tagName + '[' + attribute + '="' + quote(value) + '"]';
      if (isUnique(selector, element)) {
        return selector;
      }
      const attrOnlySelector = '[' + attribute + '="' + quote(value) + '"]';
      if (isUnique(attrOnlySelector, element)) {
        return attrOnlySelector;
      }
    }
    return cssPath(element);
  };

  const visible = (element) => {
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    return rect.width > 0 &&
      rect.height > 0 &&
      style.display !== 'none' &&
      style.visibility !== 'hidden' &&
      style.opacity !== '0' &&
      element.getAttribute('aria-hidden') !== 'true';
  };

  const enabled = (element) => {
    return !element.disabled && element.getAttribute('aria-disabled') !== 'true';
  };

  const textOf = (element) => {
    const value = element.value;
    return [element.innerText, element.textContent, value].find((text) => text && String(text).trim())?.trim() || '';
  };

  const elementKind = (element) => {
    const tagName = element.tagName.toLowerCase();
    const role = element.getAttribute('role') || '';
    const inputType = (element.type || '').toLowerCase();

    if (tagName === 'textarea') {
      return { type: 'textarea', actionType: 'fill' };
    }
    if (tagName === 'select') {
      return { type: 'select', actionType: 'select' };
    }
    if (tagName === 'input') {
      if (inputType === 'checkbox') {
        return { type: 'checkbox', actionType: 'check' };
      }
      if (inputType === 'radio') {
        return { type: 'radio', actionType: 'check' };
      }
      if (['button', 'submit', 'reset', 'image'].includes(inputType)) {
        return { type: 'button', actionType: 'click' };
      }
      return { type: 'input', actionType: 'fill' };
    }
    if (tagName === 'button' || role === 'button') {
      return { type: 'button', actionType: 'click' };
    }
    if (tagName === 'a' || role === 'link') {
      return { type: 'link', actionType: 'click' };
    }
    if (role === 'tab') {
      return { type: 'tab', actionType: 'click' };
    }
    if (role === 'menuitem') {
      return { type: 'menuitem', actionType: 'click' };
    }
    if (tagName === 'svg' || /icon/i.test(String(element.className))) {
      return { type: 'clickable-icon', actionType: 'click' };
    }
    return { type: 'unknown-clickable', actionType: 'click' };
  };

  const isKnownInteractive = (element) => {
    const tagName = element.tagName.toLowerCase();
    const role = element.getAttribute('role') || '';
    const className = String(element.className);
    const style = window.getComputedStyle(element);
    return ['button', 'a', 'input', 'textarea', 'select'].includes(tagName) ||
      ['button', 'link', 'tab', 'menuitem'].includes(role) ||
      element.hasAttribute('onclick') ||
      style.cursor === 'pointer' ||
      /(^|\s)(icon|btn|button)(\s|$)/i.test(className) ||
      Boolean(element.getAttribute('aria-label') && (role || element.hasAttribute('onclick')));
  };

  const seen = new Set();
  const result = [];
  const candidates = Array.from(document.querySelectorAll(candidateSelector));

  for (const candidate of candidates) {
    const closestInteractive = candidate.closest('button,a[href],input,textarea,select,[role="button"],[role="link"],[role="tab"],[role="menuitem"],[onclick]');
    const element = closestInteractive || candidate;

    if (seen.has(element) || !visible(element) || !enabled(element) || !isKnownInteractive(element)) {
      continue;
    }

    const rect = element.getBoundingClientRect();
    const kind = elementKind(element);
    seen.add(element);
    result.push({
      type: kind.type,
      text: textOf(element),
      ariaLabel: element.getAttribute('aria-label') || '',
      placeholder: element.getAttribute('placeholder') || '',
      selector: selectorFor(element),
      tagName: element.tagName.toLowerCase(),
      role: element.getAttribute('role') || '',
      href: element.href || undefined,
      name: element.getAttribute('name') || undefined,
      inputType: element.type || undefined,
      isVisible: true,
      isEnabled: true,
      boundingBox: {
        x: Math.round(rect.x),
        y: Math.round(rect.y),
        width: Math.round(rect.width),
        height: Math.round(rect.height)
      },
      actionType: kind.actionType
    });
  }

  return result.slice(0, 120);
})()
`;

export class ElementCollector {
  async collect(page: Page): Promise<InteractiveElement[]> {
    const rawElements = await page.evaluate<RawElement[]>(ELEMENT_COLLECTOR_SCRIPT);

    return rawElements.map((element, index) => ({
      ...element,
      elementId: `el_${String(index + 1).padStart(3, '0')}`,
      text: safeLabel(element.text, element.ariaLabel, element.placeholder, element.name, element.href),
      riskLevel: 'safe',
    }));
  }
}
