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
const { default: NodeCard } = await import('../src/features/tree-editor/components/cards/NodeCard.tsx');
const { NodeTypeProvider } = await import('../src/features/tree-editor/components/fields/NodeTypeProvider.tsx');
const { default: NodeIndicators } = await import('../src/features/tree-editor/components/NodeIndicators.tsx');
const { SettingsStore, useSettings } = await import('../src/features/preferences/settings-store.tsx');
const { defaultCardFaces } = await import('../src/domain/trees/card-faces.ts');
const { baseTypes } = await import('../src/domain/trees/model.ts');
const { emptyQuiz } = await import('../src/domain/trees/quiz.ts');
const { translateText } = await import('../src/shared/i18n/i18n.ts');

const category = {
  id: 'group', parentId: null, kind: 'category', name: 'Group',
  props: [], description: '', image: '', color: '#123456', order: 0,
};
const question = (id, points) => ({
  ...category, id, parentId: 'group', kind: 'item', name: id,
  quiz: { ...emptyQuiz, points, prompt: 'What is two plus two?', correct: '4' },
});
const first = question('first', 2.5), second = question('second', 3.5);
const tree = { id: 'study-tree', type: 'quiz', nodes: [category, first, second] };
const base = {
  tree, activeType: baseTypes.find((type) => type.id === 'quiz'),
  user: null, owned: false, multiIds: new Set(), selected: null, cardFace: 'image',
  $tr: (text) => translateText(text, 'en'), setSelected() {},
};
const number = new Intl.NumberFormat('ar', { maximumFractionDigits: 4 });

function App({ view, inspector = false, node = category, standalone = false }) {
  const { load } = useSettings();
  React.useEffect(() => { void load(null); }, [load]);
  return React.createElement(
    WorkspaceContext.Provider, { value: { ...base, view } },
    React.createElement(
      NodeTypeProvider, null, standalone
        ? React.createElement(NodeIndicators, { node })
        : React.createElement(NodeCard, { node, inspector }),
    ),
  );
}
const card = (view, options) => React.createElement(SettingsStore, null, React.createElement(App, { view, ...options }));
const flattenText = (node) => typeof node === 'string' ? node : node.children.map(flattenText).join('');
const visible = (renderer) => renderer.root.findByProps({ className: 'card-live-face' });
const marks = (face, expectedName) => {
  const selector = { className: 'node-score node-score-card' };
  const badge = face.findByProps(selector);
  assert.equal(face.findByProps({ className: 'card-preview-controls' }).findByProps(selector), badge);
  assert.equal(badge.props.title, expectedName);
  assert.equal(flattenText(badge.findByProps({ className: 'node-score-reading' })), expectedName);
  const number = badge.findByType('bdi');
  assert.equal(number.props.dir, 'ltr', 'earned/max numbers must not reverse when the card is RTL');
  assert.equal(number.props['aria-hidden'], 'true');
  return flattenText(number);
};

async function fixture(showBackTitle, run) {
  const priorFetch = globalThis.fetch, priorStorage = globalThis.localStorage;
  const store = new Map([['aghsan-settings:guest', JSON.stringify({
    'tree:study-tree:quizAnswers': { first: '4', second: '1' },
    'tree:study-tree:cardFaces': { ...defaultCardFaces, showBackTitle },
  })]]);
  globalThis.fetch = async () => new Response(JSON.stringify({ owner: null, values: {} }));
  globalThis.localStorage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
  try { await run(); }
  finally {
    globalThis.fetch = priorFetch;
    if (priorStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = priorStorage;
  }
}

test('grid and slides show just the max or earned/max in the controls, with an accessible label and no duplicate', async () => {
  for (const showBackTitle of [true, false]) {
    await fixture(showBackTitle, async () => {
      for (const view of ['grid', 'slides']) {
        let renderer;
        try {
          await act(async () => { renderer = create(card(view)); });
          assert.equal(renderer.root.findByType('article').props['data-card-face'], 'front');
          assert.equal(marks(visible(renderer), 'Question points: ' + number.format(6)), number.format(6));
          assert.equal(visible(renderer).findAllByType('h3').length, 1);
          await act(async () => renderer.root.findByProps({className:'card-face-indicator'}).props.onClick({stopPropagation(){}}));
          assert.equal(renderer.root.findByType('article').props['data-card-face'], 'back');
          assert.equal(marks(visible(renderer), 'Score: ' + number.format(2.5) + '. Question points: ' + number.format(6)),
            number.format(2.5) + '/' + number.format(6));
          assert.equal(visible(renderer).findAllByType('h3').length, showBackTitle ? 1 : 0);
          await act(async () => renderer.root.findByProps({className:'card-face-indicator'}).props.onClick({stopPropagation(){}}));
          assert.equal(marks(visible(renderer), 'Question points: ' + number.format(6)), number.format(6));
        } finally {
          if (renderer) await act(async () => renderer.unmount());
        }
      }
    });
  }
});
test('item cards, the inspector and generic tree badges preserve their distinct displays', async () => {
  await fixture(false, async () => {
    let renderer;
    const ratio = 'Score ' + number.format(0) + ' / ' + number.format(3.5);
    try {
      await act(async () => { renderer = create(card('grid', { node: second })); });
      assert.equal(marks(visible(renderer), 'Question points: ' + number.format(3.5)),
        number.format(3.5));
      await act(async () => renderer.root.findByProps({className:'card-face-indicator'}).props.onClick({stopPropagation(){}}));
      assert.equal(marks(visible(renderer), 'Score: ' + number.format(0) + '. Question points: ' + number.format(3.5)),
        number.format(0) + '/' + number.format(3.5));
      for (const options of [{ inspector: true, node: second }, { standalone: true, node: second }]) {
        await act(async () => renderer.update(card('grid', options)));
        assert.equal(renderer.root.findAllByProps({ className: 'node-score node-score-card' }).length, 0);
        assert.equal(flattenText(renderer.root.findByProps({ className: 'node-score' })), ratio);
      }
    } finally {
      if (renderer) await act(async () => renderer.unmount());
    }
  });
});
