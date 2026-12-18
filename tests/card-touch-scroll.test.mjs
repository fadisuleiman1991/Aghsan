import test from "node:test";
import assert from "node:assert/strict";
import { createElement, useRef } from "react";
import { act, create } from "react-test-renderer";
import {
  scrollCardThenView,
  useCardTouchScroll,
} from "../src/features/tree-editor/hooks/useCardTouchScroll.ts";

const port = (position, maximum) => ({
  scrollTop: position,
  scrollHeight: 100 + maximum,
  clientHeight: 100,
});

test("one touch movement crosses both card edges without losing its remainder", () => {
  const card = port(85, 100);
  const view = port(20, 200);
  assert.equal(scrollCardThenView([card, view], 45), 0);
  assert.deepEqual([card.scrollTop, view.scrollTop], [100, 50]);
  assert.equal(scrollCardThenView([card, view], -120), 0);
  assert.deepEqual([card.scrollTop, view.scrollTop], [0, 30]);
  assert.equal(scrollCardThenView([card, view], -45), -15);
  assert.deepEqual([card.scrollTop, view.scrollTop], [0, 0]);
});

test("vertical handoff occurs on the same held touch; horizontal and pinch stay native", async () => {
  const original = {
    Element: globalThis.Element,
    getComputedStyle: globalThis.getComputedStyle,
    IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT,
  };
  class FakeElement {
    constructor(props = {}) {
      Object.assign(this, props);
    }
    closest(selector) {
      if (selector === ".canvas-scroll") return this.view;
      if (selector.includes(".grid-card-scroll")) return this;
      return null;
    }
  }
  globalThis.Element = FakeElement;
  globalThis.getComputedStyle = (element) => ({ overflowY: element.overflowY ?? "auto" });
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const view = new FakeElement(port(15, 200));
  const card = new FakeElement({ ...port(90, 100), parentElement: view, view });
  const listeners = new Map();
  const surface = {
    contains: (target) => target === card,
    addEventListener(name, callback, options) {
      listeners.set(name, { callback, options });
    },
    removeEventListener(name) {
      listeners.delete(name);
    },
  };

  function Probe() {
    useCardTouchScroll(useRef(surface), true);
    return null;
  }

  let component;
  const dispatch = (name, x, y, { count = 1, defaultPrevented = false } = {}) => {
    const event = {
      touches: Array.from({ length: count }, (_, identifier) => ({
        identifier,
        clientX: x,
        clientY: y,
      })),
      target: card,
      cancelable: true,
      defaultPrevented,
      preventDefault() {
        this.defaultPrevented = true;
      },
    };
    listeners.get(name).callback(event);
    return event.defaultPrevented;
  };
  try {
    await act(async () => {
      component = create(createElement(Probe));
    });
    assert.equal(listeners.get("touchmove").options.passive, false);
    dispatch("touchstart", 120, 200);
    assert.equal(dispatch("touchmove", 120, 170), true);
    assert.deepEqual([card.scrollTop, view.scrollTop], [100, 35]);
    assert.equal(dispatch("touchmove", 121, 145), true);
    assert.deepEqual([card.scrollTop, view.scrollTop], [100, 60]);
    dispatch("touchend", 121, 145, { count: 0 });

    dispatch("touchstart", 120, 200);
    assert.equal(dispatch("touchmove", 80, 198), false);
    assert.equal(dispatch("touchmove", 80, 140), false);
    dispatch("touchstart", 120, 200, { count: 2 });
    assert.equal(dispatch("touchmove", 121, 170, { count: 2 }), false);
    assert.deepEqual([card.scrollTop, view.scrollTop], [100, 60]);
  } finally {
    if (component) await act(async () => component.unmount());
    Object.assign(globalThis, original);
  }
  assert.equal(listeners.size, 0);
});
