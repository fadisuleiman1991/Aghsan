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
const { WorkspaceTranslationAuditProvider, WorkspaceTranslationAuditButton, useTranslationAudit } =
  await import('../src/workspace/components/WorkspaceTranslationAudit.tsx');
const { usePreferences } = await import('../src/features/preferences/preferences.tsx');

const definition = (id, name, extra = {}) => ({ id, name, type: 'text', options: [], children: [], ...extra });
const translated = (source, de) => ({ source, values: { de } });
const fields = [definition('note', 'Note', { dataTranslations: [translated('Note', 'Notiz')] }), definition('other', 'Note')];
const node = {
  id: 'leaf', parentId: 'group', name: 'Leaf', description: 'Untranslated description',
  kind: 'item', props: [
    { id: 'note', name: 'Note', value: 'Old manual', translations: { de: 'Handarbeit' }, children: [] },
    { id: 'other', name: 'Note', value: '42', children: [] },
  ],
  dataTranslations: [translated('Leaf', 'Blatt')],
};

test('translation audit finds hidden descendant gaps, respects legacy values and keeps UI language unchanged', async () => {
  const tree = { id: 'tree', name: 'Tree', nodes: [node], localizedName: { source: 'Tree', variants: { de: 'Baum' } } };
  const ctx = { tree, trees: [{ id: 'outside', owner: 'owner', name: 'Outside tree' }],
    folders: [{ id: 'f', name: 'Outside folder' }], user: { id: 'owner' }, definitions: fields, $tr: text => text };
  let audit, ui;
  function Probe() { audit = useTranslationAudit(); ui = usePreferences().activeLanguage; return null; }
  let renderer;
  await act(async () => { renderer = create(
    React.createElement(WorkspaceContext.Provider, { value: ctx },
      React.createElement(WorkspaceTranslationAuditProvider, null,
        React.createElement(WorkspaceTranslationAuditButton), React.createElement(Probe)))
  ); });
  assert.equal(audit.rows().length, 0);
  assert.equal(ui, 'ar');
  await act(async () => { renderer.root.findByProps({ className: 'icon-button workspace-translation-audit-trigger' }).props.onClick(); });
  assert.equal(renderer.root.findAllByType('hr').length, 0, 'no divider when there are no review actions');
  await act(async () => { renderer.root.findByProps({ lang: 'de' }).parent.props.onClick(); });
  assert.equal(ui, 'ar');
  assert.equal(audit.code, 'de');
  assert.equal(audit.treeMissing, false);
  assert.equal(audit.nodeMissingField(node, 'name'), false);
  assert.equal(audit.nodeMissingField(node, 'property.note'), false);
  assert.equal(audit.nodeMissingField(node, 'property.other'), false);
  assert.equal(audit.definitionMissing('note', 'Note'), false);
  assert.equal(audit.definitionMissing('other', 'Note'), true);
  assert.deepEqual(audit.rows().map(({ fields }) => fields.map(({ key }) => key)), [['description']]);
  assert.equal(renderer.root.findAllByType('dialog').length, 0, 'choosing a language does not open a dialog or insert report content');
  await act(async () => { renderer.root.findByProps({ className: 'icon-button workspace-translation-audit-trigger' }).props.onClick(); });
  const menu = renderer.root.findByProps({ className: 'workspace-translation-audit-menu' });
  const divider = menu.children.findIndex(child => child.type === 'hr');
  assert(divider > 0 && menu.children[divider - 1].props['aria-pressed'] !== undefined);
  assert.equal(menu.children[divider + 1].children.join(''), 'عرض تقرير المراجعة');
  await act(async () => { renderer.root.findAllByType('button').find(button => button.children.join('') === 'عرض تقرير المراجعة').props.onClick(); });
  const report = JSON.stringify(renderer.toJSON());
  assert.match(report, /Untranslated description/);
  assert.doesNotMatch(report, /Outside folder|Outside tree/);
  await act(async () => { renderer.root.findByProps({ className: 'icon-button dialog-close' }).props.onClick(); });
  await act(async () => { renderer.root.findByProps({ className: 'icon-button workspace-translation-audit-trigger' }).props.onClick(); });
  await act(async () => { renderer.root.findAllByType('button').find(button => /إيقاف مراجعة/.test(button.children.join(''))).props.onClick(); });
  assert.equal(audit.rows().length, 0);
  await act(async () => renderer.unmount());
});

test('missing gray treatment is restricted to actual table content', () => {
  const css = readFileSync(new URL('../src/workspace/styles/workspace.css', import.meta.url), 'utf8');
  assert.match(css, /^\.data-table \[data-translation-missing\] \{/m);
  assert.doesNotMatch(css, /^\[data-translation-missing\]/m);
  const component = (path) => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');
  assert.match(component('features/tree-editor/components/table/TableView.tsx'), /data-translation-missing/);
  for (const filename of ['cards/NodeCard', 'outline/TreeOutline', 'NodeIndicators', 'cards/QuizFace', 'TreeHeading'])
    assert.doesNotMatch(component('features/tree-editor/components/' + filename + '.tsx'), /data-translation-missing/);
  assert.doesNotMatch(component('workspace/components/WorkspaceTranslationAudit.tsx'), /data-translation-missing/);
});

test('advanced management checks only the real library names in its own rows', async () => {
  const original = { ...node, id: 'tree:a', name: 'Leaf' };
  const missing = { ...node, id: 'folder:b', name: 'Folder', dataTranslations: undefined };
  const tree = { id: 'meta_owner', name: 'Advanced Management', nodes: [original, missing] };
  let audit, renderer;
  function Probe() { audit = useTranslationAudit(); return null; }
  await act(async () => { renderer = create(
    React.createElement(WorkspaceContext.Provider, { value: { tree, trees: [], folders: [], definitions: [] } },
      React.createElement(WorkspaceTranslationAuditProvider, null,
        React.createElement(WorkspaceTranslationAuditButton), React.createElement(Probe)))
  ); });
  await act(async () => { renderer.root.findByProps({ className: 'icon-button workspace-translation-audit-trigger' }).props.onClick(); });
  await act(async () => { renderer.root.findByProps({ lang: 'de' }).parent.props.onClick(); });
  assert.equal(audit.treeMissing, false);
  assert.deepEqual(audit.rows().map(({ node, fields }) => [node.id, fields.map(({ key }) => key)]), [['folder:b', ['name']]]);
  await act(async () => renderer.unmount());
});
