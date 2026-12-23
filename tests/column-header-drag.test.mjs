import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { act, create } from "react-test-renderer";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
registerHooks({
  resolve(name, context, next) {
    if (name.startsWith(".") && !/\.[a-z]+$/i.test(name)) {
      const file = new URL(name + ".ts", context.parentURL);
      if (existsSync(file)) return { url: file.href, shortCircuit: true };
    }
    return next(name, context);
  },
});
const { useColumnHeaderDrag } =
  await import("../src/features/tree-editor/hooks/useColumnHeaderDrag.ts");

import { columnSortableDom } from "./helpers/column-sortable-dom.mjs";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { sortableDropEdge } = await import("../src/shared/ui/hooks/useSortableDrag.ts");

test("the insertion line matches forward and backward destinations", () => {
  const keys = ["a", "b", "c", "d"];
  assert.equal(sortableDropEdge(keys, "a", "c"), "after");
  assert.equal(sortableDropEdge(keys, "c", "a"), "before");
  assert.equal(sortableDropEdge(keys, "a", undefined), undefined);
});

test("press and drag previews the held title and a line without shifting neighbors; cancel restores", async () => {
  const keys = ["p", "a", "b", "c"];
  const widths = [30, 70, 100, 120];
  const starts = [0, 30, 100, 200];
  const { slot, carries } = columnSortableDom();
  const table = {
    querySelectorAll: () => keys.map((key, index) => slot({ columnKey: key }, {
      left: starts[index], right: starts[index] + widths[index], width: widths[index],
      top: 0, bottom: 40, height: 40,
    })),
    parentElement: { scrollLeft: 0 },
  };
  const button = { setPointerCapture() {} };
  const event = x => ({ button: 0, isPrimary: true, pointerId: 7, currentTarget: button, clientX: x, clientY: 10, preventDefault() {}, stopPropagation() {} });
  const moved = [];
  let drag;
  function Harness() {
    drag = useColumnHeaderDrag({ current: table }, keys, ["p"], "ltr", (...move) => moved.push(move));
    return null;
  }
  let view;
  await act(() => { view = create(React.createElement(Harness)); });
  await act(() => drag.grip("a").onPointerDown(event(45)));
  await act(() => drag.grip("a").onPointerMove(event(155)));
  assert.equal(drag.item("b").edge, "after");
  assert.equal(drag.item("a").held, true);
  assert.equal([...carries][0]?.style.transform, "translate3d(140px, 0px, 0)");
  assert.equal(drag.item("b").offset, undefined);
  assert.equal(drag.item("p").edge, undefined);
  assert.deepEqual(moved, []);
  await act(() => drag.grip("a").onPointerCancel(event(155)));
  assert.equal(drag.item("a").held, false);
  assert.equal(carries.size, 0);
  assert.deepEqual(moved, []);
  await act(() => drag.grip("a").onPointerDown(event(45)));
  await act(() => drag.grip("a").onPointerMove(event(219)));
  await act(() => drag.grip("a").onPointerUp(event(219)));
  assert.deepEqual(moved, [["a", "c"]]);
  assert.equal(drag.previewing, false);
  await act(() => view.unmount());
});
