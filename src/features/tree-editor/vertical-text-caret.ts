/** Check the wrapped line, not just embedded newlines. When measurement is
 * unavailable, keep the textarea's native caret behavior. */
export function canMoveTextCaret(field: HTMLTextAreaElement, direction: "up" | "down"): boolean {
  const { selectionStart, selectionEnd, value, ownerDocument } = field;
  if (selectionStart !== selectionEnd) return true;
  if (!value || (direction === "up" ? selectionStart === 0 : selectionStart === value.length))
    return false;
  const view = ownerDocument.defaultView;
  if (!view || !field.clientWidth) return true;
  const style = view.getComputedStyle(field);
  const mirror = ownerDocument.createElement("div");
  Object.assign(mirror.style, {
    position: "fixed",
    top: "0",
    left: "0",
    visibility: "hidden",
    pointerEvents: "none",
    boxSizing: "border-box",
    margin: "0",
    border: "0",
    width: field.clientWidth + "px",
    padding: style.padding,
    whiteSpace: field.wrap === "off" ? "pre" : "pre-wrap",
    overflowWrap: style.overflowWrap === "normal" ? "break-word" : style.overflowWrap,
    wordBreak: style.wordBreak,
    direction: style.direction,
    fontFamily: style.fontFamily,
    fontSize: style.fontSize,
    fontWeight: style.fontWeight,
    fontStyle: style.fontStyle,
    fontStretch: style.fontStretch,
    fontVariant: style.fontVariant,
    lineHeight: style.lineHeight,
    letterSpacing: style.letterSpacing,
    wordSpacing: style.wordSpacing,
    tabSize: style.tabSize,
    textIndent: style.textIndent,
  });
  const text = ownerDocument.createTextNode(value + (value.endsWith("\n") ? "\u200b" : ""));
  mirror.appendChild(text);
  ownerDocument.body.appendChild(mirror);
  const range = ownerDocument.createRange();
  function lineAt(index: number) {
    range.setStart(text, index);
    range.collapse(true);
    return range.getClientRects()[0]?.top;
  }
  try {
    const current = lineAt(selectionStart);
    const edge = lineAt(direction === "up" ? 0 : value.length);
    return current === undefined || edge === undefined || Math.abs(current - edge) > 1;
  } finally {
    mirror.remove();
  }
}
