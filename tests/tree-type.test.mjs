import { mockMenuDocument, menuDocument, makePromptWrapper, optionsOf } from "./helpers/ui-controls.mjs";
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
mockMenuDocument();
const { default: FieldMenu } = await import("../src/shared/ui/FieldMenu.tsx");
const withPrompts = await makePromptWrapper();
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { WorkspaceContext } = await import('../src/workspace/context.tsx');
const { default: TreeOpsDialog } = await import('../src/features/tree-editor/components/tree-settings/TreeOpsDialog.tsx');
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
  await act(async () => { renderer = create(withPrompts(menu(true))); });
  const control = renderer.root.findAllByType(FieldMenu).find(node => node.props["aria-label"] === field["aria-label"]);
  assert.equal(control.props.value, 'content');
  await act(async () => control.props.onValueChange('missing'));
  assert.equal(converted, undefined);
  await act(async () => control.props.onValueChange('quiz'));
  assert.deepEqual(converted, { ...tree, type: 'quiz' });
  assert.equal(dirty, true);
  await act(async () => renderer.update(withPrompts(menu(true, converted, true))));
  assert.equal(renderer.root.findAllByType(FieldMenu).find(node => node.props["aria-label"] === field["aria-label"]).props.disabled, true);
  await act(async () => renderer.update(withPrompts(menu(false))));
  assert.equal(renderer.root.findAllByProps(field).length, 0);
  await act(async () => renderer.update(withPrompts(menu(true, { ...tree, id: 'meta_owner' }))));
  assert.equal(renderer.root.findAllByProps(field).length, 0);
  await act(async () => renderer.unmount());
});

test('new trees omit the retired Properties type, while legacy trees and custom types keep their identity', async () => {
  const { default: TreeDialog } = await import('../src/features/tree-editor/components/tree-settings/TreeDialog.tsx');
  const { selectableTreeTypes } = await import('../src/domain/trees/model.ts');
  const custom = { id: 'my-inventory', name: 'Inventory', semantics: 'properties' };
  const types = [...baseTypes, custom];
  const expected = ['content', 'tasks', 'quiz', 'knowledge', 'stem', 'my-inventory'];
  assert.deepEqual(selectableTreeTypes(types).map(t => t.id), expected);
  assert.deepEqual(selectableTreeTypes(types, 'properties').map(t => t.id),
    ['content', 'tasks', 'quiz', 'knowledge', 'properties', 'stem', 'my-inventory']);
  assert.ok(baseTypes.some(t => t.id === 'properties'));
  let renderer;
  await act(async () => {
    renderer = create(React.createElement(WorkspaceContext.Provider, { value: {
      modal: 'tree', newTree: { name: '', type: 'content', folder: '' }, types,
      folders: [], $tr: (text) => translateText(text, 'en'),
      typeName: (t) => translateText(t.name, 'en'),
    } }, React.createElement(TreeDialog)));
  });
  assert.deepEqual(optionsOf(renderer.root.findAllByType(FieldMenu).find(s => s.props.value === 'content')), expected);
  await act(async () => renderer.unmount());
});

test('the information dialog opens with an overview and downloads the matching guide in Arabic, English and German', async () => {
  const { default: HelpDialog } = await import('../src/workspace/components/HelpDialog.tsx');
  const { messages } = await import('../src/shared/i18n/translations.ts');
  const render = (language, modal = 'help') => React.createElement(WorkspaceContext.Provider, {
    value: { modal, language, $tr: (text) => translateText(text, language) },
  }, React.createElement(HelpDialog));
  let renderer;
  await act(async () => { renderer = create(render('ar')); });
  for (const language of ['ar', 'en', 'de']) {
    await act(async () => renderer.update(render(language)));
    assert.equal(renderer.root.findByType('p').children.join(''), translateText(messages.aboutAghsanIntro, language));
    assert.equal(renderer.root.findAllByType('section').length, 5);
    assert.equal(renderer.root.findAllByType('h3')[0].children.join(''), translateText(messages.aboutOrganize, language));
    assert.equal(renderer.root.findAllByType('li').length, 18);
    const link = renderer.root.findByType('a');
    const pdf = `Aghsan-User-Guide-${language.toUpperCase()}.pdf`;
    assert.equal(link.props.href, `/guides/${pdf}`);
    assert.equal(link.props.download, pdf);
    assert.match(link.props.className, /\bprimary\b/);
    assert.ok(link.children.includes(translateText(messages.downloadUserGuide, language)));
    assert.equal(readFileSync(new URL(`../docs/user-guide/${pdf}`, import.meta.url)).subarray(0, 5).toString(), '%PDF-');
    for (const feature of [messages.aboutCustomFields, messages.aboutDataTranslation, messages.aboutTranslationReview, messages.aboutColumnWidths])
      assert.ok(renderer.root.findAllByType('li').some(li => li.children.join('') === translateText(feature, language)));
  }
  await act(async () => renderer.update(render('de', 'tree')));
  assert.equal(renderer.toJSON(), null);
  await act(async () => renderer.unmount());
});

test('the guide uses Android Downloads when supported and keeps the older file-picker fallback', async () => {
  const { default: HelpDialog } = await import('../src/workspace/components/HelpDialog.tsx');
  const originals = { window: globalThis.window, document: globalThis.document, fetch: globalThis.fetch };
  const createObjectURL = URL.createObjectURL;
  let renderer, saved, requested, prevented = false;
  try {
    globalThis.window = { NativeFiles: {} };
    globalThis.document = {
      createElement: () => ({ click() { saved = { href: this.href, name: this.download }; }, remove() {} }),
      body: { appendChild() {} },
    };
    URL.createObjectURL = (blob) => {
      assert.equal(blob.type, 'application/pdf');
      return 'blob:https://aghsan.test/guide';
    };
    globalThis.fetch = async (url) => {
      requested = url;
      return new Response('%PDF-test');
    };
    await act(async () => { renderer = create(React.createElement(WorkspaceContext.Provider, {
      value: { modal: 'help', language: 'de', $tr: (text) => translateText(text, 'de') },
    }, React.createElement(HelpDialog))); });
    const timer = globalThis.setTimeout;
    globalThis.setTimeout = (cb, ms, ...args) => {
      const pending = timer(cb, ms, ...args);
      if (ms === 20000) pending.unref();
      return pending;
    };
    try {
      await act(async () => renderer.root.findByType('a').props.onClick({ preventDefault() { prevented = true; } }));
    } finally {
      globalThis.setTimeout = timer;
    }
    assert.equal(prevented, true);
    assert.equal(requested, '/guides/Aghsan-User-Guide-DE.pdf');
    assert.deepEqual(saved, { href: 'blob:https://aghsan.test/guide', name: 'Aghsan-User-Guide-DE.pdf' });
    globalThis.fetch = async () => new Response('<html>Not a PDF</html>');
    saved = null;
    await act(async () => renderer.root.findByType('a').props.onClick({ preventDefault() {} }));
    assert.equal(saved, null);
    assert.match(renderer.root.findByProps({ role: 'alert' }).children.join(''), /Versuch es erneut/);
    globalThis.fetch = async () => assert.fail('native direct download must not use the legacy picker');
    let nativeLanguage;
    globalThis.window.aghsanDownloadGuide = (language) => {
      nativeLanguage = language;
      return true;
    };
    await act(async () => renderer.root.findByType('a').props.onClick({ preventDefault() {} }));
    assert.equal(nativeLanguage, 'DE');
    assert.equal(renderer.root.findAllByProps({ role: 'alert' }).length, 0);
    globalThis.window.aghsanDownloadGuide = () => false;
    await act(async () => renderer.root.findByType('a').props.onClick({ preventDefault() {} }));
    assert.match(renderer.root.findByProps({ role: 'alert' }).children.join(''), /Versuch es erneut/);
  } finally {
    if (renderer) await act(async () => renderer.unmount());
    Object.assign(globalThis, originals);
    URL.createObjectURL = createObjectURL;
  }
});
