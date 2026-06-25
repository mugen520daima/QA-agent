export function cssEscape(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export function selectorFromAttribute(attribute: string, value: string): string {
  return `[${attribute}="${cssEscape(value)}"]`;
}
