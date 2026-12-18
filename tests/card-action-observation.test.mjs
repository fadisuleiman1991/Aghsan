import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { act, create } from "react-test-renderer";

registerHooks({resolve(s,c,next) {
  if(s.startsWith(".") && !/\.[a-z]+$/i.test(s)) {
    const file=new URL(s+".ts",c.parentURL);
    if(existsSync(fileURLToPath(file))) return {url:file.href,shortCircuit:true};
  }
  return next(s,c);
}});
const {useCardActionFit}=await import("../src/features/tree-editor/hooks/useCardActionFit.ts");

test("card overflow recalculates when a shortcut appears without the card changing size", async () => {
  let observeChildren, cleanup=0, controller, instance;
  const observed=new Set();
  const el=(width,cardShortcut)=>({dataset:{cardShortcut},getBoundingClientRect:()=>({width})});
  const menu=el(28), branches=el(24,"branches"), favorite=el(28,"favorite");
  let shortcuts=[favorite];
  const row={clientWidth:65, querySelector:()=>menu,
    querySelectorAll: selector => selector.includes("fixed") ? [] : shortcuts};
  const globals={
    ResizeObserver:class {observe(e){observed.add(e);}unobserve(e){observed.delete(e);}disconnect(){observed.clear();}},
    MutationObserver:class {constructor(cb){observeChildren=cb;}observe(){}disconnect(){cleanup++;}},
    getComputedStyle:()=>({columnGap:"3px",paddingInlineStart:"0",paddingInlineEnd:"0"}),
    IS_REACT_ACT_ENVIRONMENT:true,
  };
  const old=Object.fromEntries(Object.keys(globals).map(key=>[key,globalThis[key]]));
  Object.assign(globalThis,globals);
  function Probe(){controller=useCardActionFit(false,true);return React.createElement("div",{ref:controller.footer});}
  try {
    await act(async()=>{instance=create(React.createElement(Probe),{createNodeMock:()=>row});});
    assert.equal(controller.hidden.size,0);
    shortcuts=[branches,favorite];
    await act(async()=>observeChildren());
    assert(observed.has(branches));
    assert.deepEqual([...controller.hidden],["branches"]);
    shortcuts=[favorite];
    await act(async()=>observeChildren());
    assert(!observed.has(branches));
    assert.equal(controller.hidden.size,0);
  } finally {
    if(instance) await act(async()=>instance.unmount());
    Object.assign(globalThis,old);
  }
  assert.equal(cleanup,1);
});
