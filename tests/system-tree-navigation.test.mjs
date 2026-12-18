import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { act, create } from "react-test-renderer";
import { useSystemTreeNavigation } from "../src/features/app-management/useSystemTreeNavigation.ts";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test("system-tree navigation keeps unsaved changes until the latest pending action is confirmed", async () => {
  const guard = { current: null };
  const events = [];
  let navigation, view;
  function Probe({ dirty }) {
    navigation = useSystemTreeNavigation(dirty, guard);
    return null;
  }

  await act(async () => { view = create(createElement(Probe, { dirty: false })); });
  await act(async () => guard.current(() => events.push("clean")));
  assert.deepEqual(events, ["clean"]);
  assert.equal(navigation.leave, false);

  await act(async () => view.update(createElement(Probe, { dirty: true })));
  await act(async () => guard.current(() => events.push("cancelled")));
  assert.equal(navigation.leave, true);
  assert.deepEqual(events, ["clean"]);
  await act(async () => navigation.cancelNavigation());
  assert.equal(navigation.leave, false);
  await act(async () => navigation.finishNavigation());
  assert.deepEqual(events, ["clean"]);

  await act(async () => {
    guard.current(() => events.push("superseded"));
    guard.current(() => events.push("confirmed"));
  });
  assert.equal(navigation.leave, true);
  await act(async () => {
    navigation.finishNavigation();
    navigation.finishNavigation();
  });
  assert.equal(navigation.leave, false);
  assert.deepEqual(events, ["clean", "confirmed"]);

  await act(async () => view.unmount());
  assert.equal(guard.current, null);
});
