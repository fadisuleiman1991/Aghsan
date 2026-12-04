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
