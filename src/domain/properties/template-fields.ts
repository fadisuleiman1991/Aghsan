export function propertyTokens(
  keys: string[],
  separator: string,
  labels?: Record<string, string>,
) {
  return [...new Set(keys)]
    .filter((k) => k.startsWith("p:"))
    .map((k) => (labels?.[k] ? labels[k] + ": " : "") + "{{" + k + "}}")
    .join(separator);
}
export function insertTemplateText(
  template: string,
  text: string,
  start = template.length,
  end = start,
) {
  start = Math.max(0, Math.min(start, template.length));
  end = Math.max(start, Math.min(end, template.length));
  return {
    value: template.slice(0, start) + text + template.slice(end),
    caret: start + text.length,
  };
}

// Text import fields are delimiter-based. Insert a visible separator only
// where a new token would otherwise touch another token directly.
export function insertSeparatedTemplateToken(
  template: string,
  token: string,
  separator: string,
  start = template.length,
  end = start,
) {
  for (const match of template.matchAll(/\{\{[^{}]+\}\}/g)) {
    const first = match.index!, last = first + match[0].length;
    if (start === end && start > first && start < last) {
      start = end = last;
      break;
    }
    if (start > first && start < last) start = first;
    if (end > first && end < last) end = last;
  }
  const left = template.slice(0, start);
  const right = template.slice(end);
  const before = /\{\{[^{}]+\}\}$/.test(left) ? separator : "";
  const after = /^\{\{[^{}]+\}\}/.test(right) ? separator : "";
  const result = insertTemplateText(template, before + token + after, start, end);
  return { ...result, caret: result.caret - after.length };
}
