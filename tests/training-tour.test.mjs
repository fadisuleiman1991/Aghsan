import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import React from 'react';
import { act, create } from 'react-test-renderer';
import { mockMenuDocument, makePromptWrapper } from './helpers/ui-controls.mjs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';

registerHooks({resolve(specifier, context, next) {
  if (specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier)) {
    for (const ext of ['.ts', '.tsx']) {
      const url = new URL(specifier + ext, context.parentURL);
      if (existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true };
    }
  }
  return next(specifier, context);
}, load(url, context, next) {
  if (url.startsWith('file:') && /\.tsx?$/.test(url) && !url.includes('node_modules')) {
    const file = fileURLToPath(url);
    return { format: 'module', source: ts.transpileModule(readFileSync(file, 'utf8'), {
      fileName: file, compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX }
    }).outputText, shortCircuit: true };
  }
  return next(url, context);
}});
const { lessonCopy, nextGroupStep, nextStep, previousGroupStep, previousStep, tourGroups, tourPosition, tourSteps } =
  await import('../src/features/training/training-tour.ts');

test('each tour lesson has copy and a unique position within its topic group', () => {
  assert.equal(tourGroups.length, 6);
  assert.equal(tourSteps.slice(1,-1).length, 30);
  assert.equal(tourSteps.length, new Set(tourSteps).size);
  for (const [groupIndex, group] of tourGroups.entries()) {
    for (const [stepIndex, step] of group.steps.entries()) {
      assert.deepEqual(tourPosition(step), { group, groupIndex, stepIndex });
      const [title, body] = lessonCopy((message, ...args) =>
        message.replace(/\{(\d+)\}/g, (matched, i) => String(args[+i] ?? matched)), step);
      assert.ok(title.length > 3 && body.length > 15, step);
      assert.doesNotMatch(body, /\{\d+\}/);
    }
  }
});

test('step navigation and group navigation independently include intro and finish', () => {
  assert.equal(previousStep('intro'), 'intro');
  assert.equal(nextStep('intro'), 'library');
  assert.equal(nextStep('types'), 'workspace');
  assert.equal(nextStep('expand'), 'selection');
  assert.equal(previousStep('selection'), 'expand');
  assert.equal(previousGroupStep('selection'), 'library');
  assert.equal(nextGroupStep('edit'), 'views');
  assert.equal(previousGroupStep('privacy'), 'import');
  assert.equal(nextGroupStep('privacy'), 'done');
  assert.equal(previousGroupStep('done'), 'account');
  assert.equal(previousStep('done'), 'privacy');
  assert.equal(nextStep('done'), 'done');
});

test('the rendered tour advances from an actual selection, and previous navigation holds the revisited step', async () => {
  mockMenuDocument();
  globalThis.matchMedia = () => Object.assign(new EventTarget(), { matches: false });
  globalThis.window = Object.assign(new EventTarget(), { matchMedia: globalThis.matchMedia });
  globalThis.requestAnimationFrame = fn => setTimeout(fn, 0);
  globalThis.cancelAnimationFrame = clearTimeout;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const { default: TrainingWorkspace } = await import('../src/features/training/TrainingWorkspace.tsx');
  const withPrompts = await makePromptWrapper();
  let instance;
  try {
    await act(async () => { instance = create(withPrompts(React.createElement(TrainingWorkspace, { onExit() {} }))); });
    const main = () => instance.root.findAllByType('main')[0];
    const current = () => main().props['data-tour-step'];
    const checkGuide = () => {
      const rail=main().findByProps({ className:'training-guide-actions' });
      const buttons=rail.findAllByType('button');
      assert.deepEqual(buttons.map(b=>b.props['data-tour-navigation']),
        ['previous-group','previous-step','next-step','next-group','tree']);
      assert.ok(buttons.every(b=>b.props.title===b.props['aria-label']));
      assert.ok(buttons.every(b=>typeof b.props.children!=='string'),'every navigation control uses an icon');
      assert.equal(main().findByProps({className:'training-lesson-measurements'}).props.inert,true);
      assert.equal(main().findAllByProps({className:'training-lesson-measure'}).length,tourSteps.length);
    };
    const click = label => act(async () => {
      const button = main().findAllByType('button').find(btn => btn.props['aria-label'] === label || btn.props.children === label);
      assert.ok(button, label);
      button.props.onClick();
    });
    const practice = () => main().findAllByType('section').find(section => section.props['data-training-library']);
    assert.equal(current(), 'intro');
    checkGuide();
    assert.equal(practice(), undefined);
    await click('ابدأ التدريب');
    assert.equal(current(), 'library');
    checkGuide();
    assert.ok(practice(), 'library appears as a section inside the training content');
    assert.equal(main().props['data-training-library-group'], true);
    assert.equal(practice().findByType('nav').props.tabIndex, 0);
    assert.equal(practice().findAllByType('form').length, 0);
    assert.equal(main().findAllByProps({ id: 'workspace-library-sidebar' }).length, 0);
    assert.ok(practice().findAllByType('button').some(button => button.props.className === 'library-root-name'), 'uses the real library root control');
    const addFolder = practice().findAllByType('button').find(button => button.props['aria-label'] === 'إضافة مجلد');
    assert.ok(addFolder);
    await act(async () => addFolder.props.onClick());
    const form = practice().findByType('form');
    await act(async () => form.findByType('input').props.onChange({ target: { value: 'مجلد تجريبي' } }));
    await act(async () => form.props.onSubmit({ preventDefault() {} }));
    assert.ok(practice().findAllByType('bdi').some(n => n.props.children === 'مجلد تجريبي'));
    await click('تخطّي المجموعة');
    assert.equal(current(), 'selection');
    checkGuide();
    assert.equal(practice(), undefined, 'tree practice is uncluttered on other lessons');
    const checkbox = main().findAllByType('input').find(input => /^تحديد .+/.test(input.props['aria-label'] ?? '') &&
      !input.props['data-tree-select-all']);
    assert.ok(checkbox);
    await act(async () => checkbox.props.onChange());
    assert.equal(current(), 'add');
    await click('الخطوة السابقة');
    assert.equal(current(), 'selection', 'the completed selection remains visible on review');
    await click('المجموعة السابقة');
    assert.equal(current(), 'library');
    assert.ok(practice().findAllByType('bdi').some(n => n.props.children === 'مجلد تجريبي'), 'local library practice persists while moving between lessons');
    await click('الخطوة التالية');
    assert.equal(current(), 'types');
    assert.equal(practice().findAllByType('form').length, 0, 'types lesson leaves room for the catalog until creation is requested');
    const addTree = practice().findAllByType('button').find(button => button.props['aria-label'] === 'شجرة جديدة');
    assert.ok(addTree);
    await act(async () => addTree.props.onClick());
    assert.ok(practice().findByType('form'));
  } finally {
    if (instance) await act(async () => instance.unmount());
    delete globalThis.window;
    delete globalThis.matchMedia;
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  }
});
