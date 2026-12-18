import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import React from 'react';
import { renderToString } from 'react-dom/server';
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

const { normalizeProperties, validateDefinitions, propertyValue, projectProperties } =
  await import('../src/domain/properties/tree-properties.ts');
const { validateNodes } = await import('../src/domain/trees/model.ts');
const { PropertyValueFields } = await import('../src/features/tree-editor/components/fields/properties.tsx');
const { default: ExpressionInput } = await import('../src/shared/ui/ExpressionInput.tsx');

const prop = (value) => ({ id: 'amount', name: 'Amount', value, children: [] });
const amount = { id: 'amount', name: 'Amount', type: 'number', defaultMode: 'childrenSum', options: [], children: [] };
const schema = validateDefinitions([amount, {
  id: 'double', name: 'Double', type: 'number', defaultMode: 'expression',
  defaultValue: '{{p:amount}} * 2', readOnly: true, options: [], children: [],
}]);
const node = (id, parentId, value) => ({
  id, parentId, kind: id === 'parent' || id === 'branch' ? 'category' : 'item',
  name: id, props: value === undefined ? [] : [prop(value)],
  order: 0, color: '#abcdef', description: '', image: '',
});
const values = (nodes, id, property = 'amount') => propertyValue(nodes.find((n) => n.id === id).props, property);

test('leaf values, including negative numbers, aggregate bottom-up regardless of input order', () => {
  const clean = normalizeProperties([
    node('leaf1', 'branch', '12.5'),
    node('parent', null, '500'),
    node('leaf2', 'parent', '-2'),
    node('branch', 'parent', '999'),
    node('leaf3', 'branch'),
  ], schema);
  assert.equal(values(clean, 'branch'), '12.5');
  assert.equal(values(clean, 'parent'), '10.5');
  assert.equal(values(clean, 'parent', 'double'), '21');
  assert.equal(values(clean, 'leaf3'), '');
  assert.equal(clean.find((n) => n.id === 'parent').props.find((p) => p.id === 'amount').manualValue, '500');
  const draft = normalizeProperties([clean[1]], schema, [clean[2], clean[3]]);
  assert.equal(values(draft, 'parent'), '10.5');
});

test('read-only totals recalculate on edit and moving the last child restores the manual leaf value', () => {
  const initial = normalizeProperties([node('parent', null, '10'), node('leaf', 'parent', '5')], schema);
  const updated = normalizeProperties(validateNodes(initial.map((n) => ({
    ...n, props: n.props.map((p) => p.id === 'amount' ? { ...p, value: n.id === 'leaf' ? '17' : '5000' } : p),
  }))), schema);
  assert.equal(values(updated, 'parent'), '17');
  assert.equal(values(normalizeProperties(updated.slice(0, 1), schema), 'parent'), '10');
  const empty = normalizeProperties([node('parent', null), node('leaf', 'parent', '5')], schema);
  assert.equal(values(normalizeProperties(empty.slice(0, 1), schema), 'parent'), '');
  const oldSchema = validateDefinitions([{ ...amount, defaultMode: undefined }]);
  assert.equal(values(normalizeProperties(projectProperties(updated, oldSchema), oldSchema), 'parent'), '10');
  assert.throws(() => validateDefinitions([{ ...amount, type: 'text' }]));
});

test('sum property field is editable on a leaf, disabled on a parent', () => {
  const field = (hasChildren) => renderToString(React.createElement(PropertyValueFields, {
    definitions: schema.slice(0, 1), value: [prop('5')], onChange() {}, hasChildren,
  }));
  assert.match(field(true), /<fieldset class="typed-property" disabled=""/);
  assert.doesNotMatch(field(false), /<fieldset class="typed-property" disabled=""/);
});

test('expression editor renders input above property buttons and inserts at the caret', async () => {
  let instance;
  const Probe = () => {
    const [value, onChange] = React.useState('1 + 2');
    return React.createElement(ExpressionInput, {
      value, onChange, label: 'Expression', references: [{ key: 'p:amount', label: 'Amount' }],
    });
  };
  await act(async () => { instance = create(React.createElement(Probe)); });
  const area = instance.root.findByType('textarea');
  const box = instance.root.findByProps({ className: 'property-expression-field' });
  assert.equal(box.children[0].type, 'label');
  assert.equal(box.children[1].props.role, 'group');
  area.props.onSelect({ currentTarget: { selectionStart: 4, selectionEnd: 5 } });
  await act(async () => instance.root.findByType('button').props.onClick());
  assert.equal(area.props.value, '1 + {{p:amount}}');
  await act(async () => instance.unmount());
});
