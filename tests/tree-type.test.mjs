import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import React from 'react';
import { create, act } from 'react-test-renderer';
import { test } from 'node:test';
import assert from 'node:assert/strict';

registerHooks({
  resolve(s, c, next) {
    if (s.startsWith('.') && !/\.[a-z]+$/i.test(s)) {
      for (const ext of ['.tsx', '.ts']) {
        const u = new URL(s + ext, c.parentURL);
        if (existsSync(fileURLToPath(u))) return { url: u.href, shortCircuit: true };
      }
    }
    return next(s, c);
  },
  load(url, c, next) {
    if (url.startsWith('file:') && /\.tsx?$/.test(url) && !url.includes('node_modules')) {
      const fileName = fileURLToPath(url);
      return {
        format: 'module',
        source: ts.transpileModule(readFileSync(fileName, 'utf8'), {
          fileName,
          compilerOptions: { target: 99, module: 99, jsx: 4 },
        }).outputText,
        shortCircuit: true,
      };
    }
    return next(url, c);
  },
});
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { WorkspaceContext } = await import('../src/workspace/context.tsx');
const { default: TreeOpsDialog } = await import('../src/features/tree-editor/components/TreeOpsDialog.tsx');
const { baseTypes } = await import('../src/domain/trees/model.ts');
const { translateText } = await import('../src/shared/i18n/i18n.ts');
const tree = {
  id: 'existing', type: 'content', folder: null, owner: 'owner', visibility: 'private',
  name: 'Existing tree', version: 3, nodes: [{ id: 'kept' }], propertyDefinitions: [{ id: 'same' }],
};

test('tree type can be staged without modifying nodes only for an ordinary tree owner', async () => {
  let converted, dirty, renderer;
  const menu = (owned, value = tree, busy = false) => React.createElement(
    WorkspaceContext.Provider,
    { value: {
      modal: 'treeOps', tree: value, owned, busy, types: baseTypes, folders: [],
      activeType: baseTypes[0], typeName: (t) => translateText(t.name, 'en'),
      $tr: (text) => translateText(text, 'en'),
      setTree: (next) => { converted = next; },
      setDirty: (next) => { dirty = next; },
    } },
    React.createElement(TreeOpsDialog),
  );
  const field = { 'aria-label': 'Tree type' };
  await act(async () => { renderer = create(menu(true)); });
  const control = renderer.root.findByProps(field);
  assert.equal(control.props.value, 'content');
  await act(async () => control.props.onChange({ target: { value: 'missing' } }));
  assert.equal(converted, undefined);
  await act(async () => control.props.onChange({ target: { value: 'quiz' } }));
  assert.deepEqual(converted, { ...tree, type: 'quiz' });
  assert.equal(dirty, true);
  await act(async () => renderer.update(menu(true, converted, true)));
  assert.equal(renderer.root.findByProps(field).props.disabled, true);
  await act(async () => renderer.update(menu(false)));
  assert.equal(renderer.root.findAllByProps(field).length, 0);
  await act(async () => renderer.update(menu(true, { ...tree, id: 'meta_owner' })));
  assert.equal(renderer.root.findAllByProps(field).length, 0);
  await act(async () => renderer.unmount());
});
