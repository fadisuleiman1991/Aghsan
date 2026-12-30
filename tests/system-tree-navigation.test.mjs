import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { act, create } from "react-test-renderer";
import { useSystemTreeNavigation, openSystemTreeDestination } from "../src/features/app-management/useSystemTreeNavigation.ts";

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
  let cancelled = 0;
  await act(async () => guard.current(() => events.push("cancelled"), () => cancelled++));
  assert.equal(navigation.leave, true);
  assert.deepEqual(events, ["clean"]);
  await act(async () => navigation.cancelNavigation());
  assert.equal(navigation.leave, false);
  await act(async () => navigation.finishNavigation());
  assert.deepEqual(events, ["clean"]);
  assert.equal(cancelled, 1);

  await act(async () => {
    guard.current(() => events.push("superseded"), () => cancelled++);
    guard.current(() => events.push("confirmed"));
  });
  assert.equal(navigation.leave, true);
  await act(async () => {
    navigation.finishNavigation();
    navigation.finishNavigation();
  });
  assert.equal(navigation.leave, false);
  assert.deepEqual(events, ["clean", "confirmed"]);
  assert.equal(cancelled, 2);

  await act(async () => view.unmount());
  assert.equal(guard.current, null);
});

test("every advanced tree destination closes the mobile drawer before opening or guarding navigation", async () => {
  const events = [];
  let navigation, view;
  function Probe() {
    navigation = useSystemTreeNavigation(true);
    return null;
  }
  await act(async () => { view = create(createElement(Probe)); });
  const choose = (kind, current, guard = action => action(), admin = true) => openSystemTreeDestination(
    kind, current,
    () => events.push("sidebar:closed"),
    () => events.push("dialog:closed"),
    guard,
    () => events.push("library"),
    kind => events.push(kind),
    undefined, admin,
  );
  for (const kind of ["library", "interface", "operations", "code", "tests"]) {
    events.length = 0;
    choose(kind, null);
    assert.deepEqual(events, ["sidebar:closed", "dialog:closed", kind]);
  }
  events.length = 0;
  choose("code", null, undefined, false);
  assert.deepEqual(events, [], "unauthorized direct navigation does not change workspace");
  choose("tests", "tests");
  assert.deepEqual(events, ["sidebar:closed", "dialog:closed"], "reselecting closes the overlay without remounting");
  events.length = 0;
  await act(async () => choose("code", "interface", navigation.leaveFor));
  assert.deepEqual(events, ["sidebar:closed", "dialog:closed"]);
  assert.equal(navigation.leave, true);
  await act(async () => navigation.cancelNavigation());
  assert.deepEqual(events, ["sidebar:closed", "dialog:closed"], "cancellation leaves the current advanced tree in place");
  await act(async () => choose("operations", "interface", navigation.leaveFor));
  await act(async () => navigation.finishNavigation());
  assert.deepEqual(events.slice(-3), ["sidebar:closed", "dialog:closed", "operations"]);
  await act(async () => view.unmount());
});
