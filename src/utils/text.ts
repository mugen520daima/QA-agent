const UUID_PATTERN = /\b[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi;
const LONG_NUMBER_PATTERN = /\b\d{6,}\b/g;

export function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function normalizeForHash(value: string): string {
  return normalizeWhitespace(value)
    .replace(UUID_PATTERN, '<uuid>')
    .replace(LONG_NUMBER_PATTERN, '<number>')
    .toLowerCase();
}

export function truncate(value: string, maxLength: number): string {
  if (value.length <= maxLength) {
    return value;
  }
  return `${value.slice(0, maxLength)}…`;
}

export function splitVisibleText(value: string, maxItems = 80, maxItemLength = 160): string[] {
  return value
    .split('\n')
    .map(normalizeWhitespace)
    .filter(Boolean)
    .slice(0, maxItems)
    .map((item) => truncate(item, maxItemLength));
}

export function safeLabel(...values: Array<string | undefined>): string {
  const label = values.map((value) => normalizeWhitespace(value ?? '')).find(Boolean);
  return label ? truncate(label, 80) : '未命名元素';
}

export function includesAny(value: string, keywords: string[]): string | undefined {
  const normalizedValue = value.toLowerCase();
  return keywords.find((keyword) => keyword && normalizedValue.includes(keyword.toLowerCase()));
}

export function actionVerb(actionType: string): string {
  switch (actionType) {
    case 'click':
      return '点击';
    case 'fill':
      return '填写';
    case 'select':
      return '选择';
    case 'check':
      return '勾选';
    case 'uncheck':
      return '取消勾选';
    case 'press':
      return '按键';
    case 'back':
      return '返回';
    case 'closeDialog':
      return '关闭弹窗';
    default:
      return '操作';
  }
}
