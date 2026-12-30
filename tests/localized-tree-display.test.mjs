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
const { default: Breadcrumb } = await import('../src/features/tree-editor/components/Breadcrumb.tsx');
const { NodeTypeProvider } = await import('../src/features/tree-editor/components/fields/NodeTypeProvider.tsx');
const { useTreePresentation } = await import('../src/features/tree-editor/hooks/useTreePresentation.ts');
const { Preferences, usePreferences } = await import('../src/features/preferences/preferences.tsx');
const { useSettings } = await import('../src/features/preferences/settings-store.tsx');
const { baseTypes } = await import('../src/domain/trees/model.ts');
const { emptyQuiz } = await import('../src/domain/trees/quiz.ts');
const { cardExpression } = await import('../src/domain/trees/card-faces.ts');
const { definitionColumns } = await import('../src/domain/properties/tree-properties.ts');

const definition = (id, type, extra = {}) => ({ id, name: id, type, options: [], children: [], ...extra });
const propertyDefinitions = [
  definition('Text', 'text', { translatable: true }), definition('Number', 'number', { translatable: true }),
  definition('Select', 'select', { options: ['Blue'] }),
  definition('Nested', 'tree', { children: [definition('Leaf', 'text')] }),
];
const property = (id, value, extra = {}) => ({ id, name: id, value, children: [], ...extra });
const variant = (source, ar, de) => ({ source, values: { ar, ...(de ? { de } : {}) } });
const branch = {
  id: 'group', parentId: null, kind: 'category', name: 'Group', description: '',
  color: '#123456', image: '', props: [], order: 0,
  dataTranslations: [variant('Group', 'مجموعة', 'Gruppe')],
};
const choice = {
  ...branch, id: 'choice', parentId: 'group', kind: 'item', name: 'Card', description: 'Note',
  props: [
    property('Text', 'Blue', { translations: { ar: 'ترجمة يدوية' } }),
    property('Number', '2', { translations: { ar: 'اثنان' } }),
    property('Select', 'Blue'),
    property('Nested', 'Blue', { children: [property('Leaf', 'Blue')] }),
  ],
  quiz: { ...emptyQuiz, points: 2, kind: 'choice', prompt: 'Choose', choices: ['Blue', 'Red'], correct: '1', correctExplanation: 'Because' },
  dataTranslations: [
    variant('Card', 'عقدة', 'Karte'), variant('Note', 'ملاحظة', 'Notiz'),
    variant('Blue', 'أزرق', 'Blau'), variant('Red', 'أحمر', 'Rot'), variant('2', 'رقمان'),
    variant('Choose', 'اختر', 'Wähle'), variant('Because', 'السبب', 'Deshalb'),
  ],
};
const value = {
  ...branch, id: 'free', parentId: 'group', kind: 'item', name: 'Free response', order: 1,
  quiz: { ...emptyQuiz, points: 3, prompt: 'Capital', correct: 'Paris' },
  dataTranslations: [variant('Capital', 'عاصمة'), variant('Paris', 'باريس')],
};
const tree = { id: 'localized', type: 'quiz', nodes: [branch, choice, value], propertyDefinitions };
const classWithText = (root, className) => root.findByProps({ className }).findAllByType('bdi').map(flattenText);
const flattenText = (node) => typeof node === 'string' ? node : node.children.map(flattenText).join('');
const languageValues = {
  'account:locale': { language: 'ar', theme: 'dark' },
  'tree:localized:cardFaces': {
    front: [{ key: 'p:Text', showName: false, expression: '{{description}} | {{p:Text}} | {{p:Leaf}}' }],
    back: [{ key: 'description', showName: false, expression: '' }],
  },
  'tree:localized:quizAnswers': { choice: '1', free: 'Paris' },
};
const localizedStorage = () => new Map([['aghsan-settings:guest', JSON.stringify(languageValues)]]);
const contains = (filter) => ({ operator: 'contains', value: filter, exclude: false, caseSensitive: false });

test('interface locale switches localized cards, quiz text, breadcrumbs and searchable table values without altering saved data', async () => {
  const prior = { fetch: globalThis.fetch, localStorage: globalThis.localStorage, document: globalThis.document };
  const store = localizedStorage();
  globalThis.fetch = async () => new Response(JSON.stringify({ owner: null, values: {} }));
  globalThis.localStorage = { getItem: (key) => store.get(key) ?? null, setItem: (key, v) => store.set(key, v) };
  globalThis.document = { documentElement: { dataset: { motion: 'off' } }, title: '' };
  let presentation, preferences, instance;
  const snapshot = structuredClone(tree);
  function Probe({ node = choice, inspector = false, cardFace = 'image' }) {
    const { load } = useSettings();
    React.useEffect(() => { void load(null); }, [load]);
    preferences = usePreferences();
    presentation = useTreePresentation(tree);
    const context = {
      ...presentation, view: 'grid', owned: false, multiIds: new Set(), tree, current: node,
      activeType: baseTypes.find((type) => type.id === 'quiz'), user: null, cardFace,
      $tr: preferences.t, setSelected() {}, setScope() {},
    };
    return React.createElement(WorkspaceContext.Provider, { value: context },
      React.createElement(NodeTypeProvider, null, React.createElement('main', null,
        React.createElement(Breadcrumb), React.createElement(NodeCard, { node, inspector }))));
  }
  const harness = (props) => React.createElement(Preferences, null, React.createElement(Probe, props));
  const live = () => instance.root.findByProps({ className: 'card-live-face' });
  try {
    await act(async () => { instance = create(harness()); });
    assert.equal(flattenText(live().findByType('h3')), 'عقدة');
    assert.equal(instance.root.findByProps({ title: 'مجموعة' }).type, 'button');
    assert.deepEqual(classWithText(live(), 'card-face-content'), ['ملاحظة | ترجمة يدوية | أزرق']);
    assert.equal(flattenText(live().findByType('legend')), 'اختر');
    assert.deepEqual(live().findAllByProps({ className: 'quiz-option' }).map((label) => flattenText(label.findByType('bdi'))), ['أزرق', 'أحمر']);
    assert.deepEqual(live().findAllByType('input').map((input) => [input.props.value, input.props.checked]), [[0, false], [1, true]]);
    await act(async () => presentation.setView('table'));
    assert.equal(presentation.cell(choice, 'quizYourAnswer'), 'أحمر');
    assert.equal(presentation.cell(choice, 'quizCorrect'), 'أحمر');
    assert.equal(presentation.cell(choice, 'quizGrade'), '2');
    assert.equal(presentation.cell(value, 'quizCorrect'), 'باريس');
    assert.equal(presentation.cell(value, 'quizYourAnswer'), 'Paris');
    assert.equal(presentation.cell(choice, 'p:Text'), 'ترجمة يدوية');
    assert.equal(presentation.cell(choice, 'p:Number'), 'اثنان');
    assert.equal(presentation.cell(choice, 'p:Select'), 'Blue');
    assert.equal(presentation.cell(choice, 'p:Nested'), 'Blue');
    await act(async () => presentation.setSearch('عقدة'));
    assert.deepEqual([...presentation.filterContextIds], ['group']);
    assert.deepEqual(presentation.visibleRows.filter(r=>!presentation.filterContextIds?.has(r.node.id)).map(({ node }) => node.id), ['choice']);
    await act(async () => presentation.setSearch('Card'));
    assert.deepEqual(presentation.visibleRows.filter(r=>!presentation.filterContextIds?.has(r.node.id)).map(({ node }) => node.id), ['choice'], 'canonical general search still works');
    await act(async () => {
      presentation.clearFilters();
      presentation.setFilterRule('quizOptions', contains('أحمر'));
      presentation.setFilterRule('p:Number', { ...contains('2'), operator: 'equals' });
      presentation.setFilterRule('p:Select', { ...contains(''), operator: 'equals', values: ['Blue'] });
    });
    assert.deepEqual(presentation.visibleRows.filter(r=>!presentation.filterContextIds?.has(r.node.id)).map(({ node }) => node.id), ['choice']);
    await act(async () => instance.update(harness({ inspector: true })));
    assert.deepEqual(classWithText(instance.root, 'description'), ['ملاحظة']);
    const readOnlyProperties = instance.root.findAllByProps({ className: 'properties' })[0];
    assert.deepEqual(readOnlyProperties.findAllByType('dd').map(flattenText), ['ترجمة يدوية', 'اثنان', 'Blue', 'Blue', 'أزرق']);
    await act(async () => instance.update(harness({ node: value })));
    assert.equal(live().findByProps({ type: 'text' }).props.value, 'Paris');
    await act(async () => instance.update(harness({ node: value, cardFace: 'description' })));
    assert.equal(live().findByProps({ type: 'text' }).props.value, 'باريس');
    assert.equal(live().findByProps({ type: 'text' }).props.readOnly, true);
    await act(async () => {
      presentation.clearFilters();
      preferences.setLanguage('de');
      instance.update(harness());
    });
    assert.equal(flattenText(live().findByType('h3')), 'Karte');
    assert.deepEqual(classWithText(live(), 'card-face-content'), ['Notiz | Blau | Blau']);
    assert.equal(presentation.cell(choice, 'quizOptions'), 'Blau · Rot');
    assert.equal(presentation.cell(value, 'quizCorrect'), 'Paris', 'missing variant falls back to the source');
    assert.equal(cardExpression('{{name}} {{p:Select}} {{p:Leaf}}', choice, 'ar', new Map(
      definitionColumns(propertyDefinitions).map(({ definition }) => [definition.id, definition.type]),
    )), 'عقدة Blue أزرق');
    assert.deepEqual(tree, snapshot, 'display never edits source strings, quiz keys or IDs');
  } finally {
    if (instance) await act(async () => instance.unmount());
    for (const [key, val] of Object.entries(prior)) {
      if (val === undefined) delete globalThis[key]; else globalThis[key] = val;
    }
  }
});

test('private data dictionaries drive display, live filters and quiz scores without entering a shared tree or another account', async () => {
  const prior = { fetch: globalThis.fetch, localStorage: globalThis.localStorage, document: globalThis.document };
  const secret = 'note personnelle';
  const fr = {
    code: 'fr', name: 'Français', direction: 'ltr', messages: {},
    data: { Card: 'Carte personnelle', Note: secret, Blue: 'Bleu personnel', Choose: 'Choisis', Paris: 'Paris privé' },
  };
  const it = {
    code: 'it', name: 'Italiano', direction: 'ltr', messages: {},
    data: { Card: 'Scheda personale', Note: 'nota italiana', Blue: 'Blu personale', Choose: 'Scegli' },
  };
  const values = {
    ...languageValues,
    'account:locale': { language: 'ar', theme: 'dark', extraLanguage: 'fr' },
    'tree:localized:quizAnswers': { choice: '1', free: 'Paris privé' },
  };
  const store = new Map();
  let activeOwner = 'x';
  globalThis.fetch = async (path, init) => {
    if (init?.method === 'POST') return new Response(JSON.stringify({ ok: true }));
    if (path === '/api/language-packs') return new Response(JSON.stringify({ packs: activeOwner === 'x' ? [fr, it] : [] }));
    if (path === '/api/preferences') return new Response(JSON.stringify({
      owner: activeOwner,
      values: activeOwner === 'x' ? structuredClone(values) : { 'account:locale': { language: 'ar', theme: 'dark' } },
    }));
    throw new Error('Unexpected request: ' + path);
  };
  globalThis.localStorage = { getItem: (key) => store.get(key) ?? null, setItem: (key, val) => store.set(key, val), removeItem: (key) => store.delete(key) };
  globalThis.document = { documentElement: { dataset: { motion: 'off' } }, title: '' };
  let presentation, preferences, instance;
  const snapshot = structuredClone(tree);
  function Probe({ owner, node = choice, cardFace = 'image' }) {
    const { load } = useSettings();
    React.useEffect(() => { void load(owner); }, [load, owner]);
    preferences = usePreferences();
    presentation = useTreePresentation(tree, baseTypes, owner);
    const context = {
      ...presentation, view: 'grid', owned: false, multiIds: new Set(), tree, current: node,
      activeType: baseTypes.find((type) => type.id === 'quiz'), user: { id: owner }, cardFace,
      $tr: preferences.t, setSelected() {}, setScope() {},
    };
    return React.createElement(WorkspaceContext.Provider, { value: context },
      React.createElement(NodeTypeProvider, null, React.createElement('main', null,
        React.createElement(Breadcrumb), React.createElement(NodeCard, { node }))));
  }
  const harness = (props) => React.createElement(Preferences, null, React.createElement(Probe, { owner: activeOwner, ...props }));
  const live = () => instance.root.findByProps({ className: 'card-live-face' });
  try {
    await act(async () => { instance = create(harness()); });
    assert.equal(flattenText(live().findByType('h3')), 'Carte personnelle');
    assert.deepEqual(classWithText(live(), 'card-face-content'), [secret + ' | Bleu personnel | Bleu personnel']);
    assert.equal(flattenText(live().findByType('legend')), 'Choisis');
    assert.deepEqual(live().findAllByProps({ className: 'quiz-option' }).map((label) => flattenText(label.findByType('bdi'))),
      ['Bleu personnel', 'Red'], 'missing private keys fall back to source, not a built-in variant');
    await act(async () => presentation.setView('table'));
    assert.equal(presentation.cell(choice, 'p:Text'), 'Bleu personnel');
    assert.equal(presentation.cell(choice, 'p:Number'), '2');
    assert.equal(presentation.cell(choice, 'p:Select'), 'Blue');
    assert.equal(presentation.cell(value, 'quizGrade'), '3');
    await act(async () => instance.update(harness({ node: value, cardFace: 'description' })));
    assert.equal(live().findByProps({ type: 'text' }).props.value, 'Paris privé');
    await act(async () => presentation.setSearch(secret));
    assert.deepEqual(presentation.visibleRows.filter(r=>!presentation.filterContextIds?.has(r.node.id)).map(({ node }) => node.id), ['choice']);
    await act(async () => { preferences.setActiveLanguage('it'); });
    assert.deepEqual(presentation.visibleRows.filter(r=>!presentation.filterContextIds?.has(r.node.id)).map(({ node }) => node.id), [], 'pack changes invalidate cached localized search');
    assert.equal(presentation.cell(value, 'quizGrade'), '3', 'an answer still counts when switching away from its installed pack');
    assert.equal(live().findByProps({ type: 'text' }).props.value, 'Paris', 'the key follows the active language, not its accepted alternatives');
    await act(async () => { presentation.clearFilters(); instance.update(harness()); });
    assert.equal(flattenText(live().findByType('h3')), 'Scheda personale');
    await act(async () => { preferences.setActiveLanguage('de'); });
    assert.equal(presentation.cell(value, 'quizGrade'), '3', 'the accepted private answer also retains credit in a built-in locale');
    const { exportObject } = await import('../src/features/export/export-data.ts');
    assert(!JSON.stringify(exportObject({ ...tree, name: 'Shared tree' })).includes(secret));
    assert.deepEqual(tree, snapshot);
    activeOwner = 'y';
    await act(async () => instance.update(harness()));
    assert.equal(flattenText(live().findByType('legend')), 'اختر');
    assert.equal(flattenText(live().findByType('h3')), 'عقدة');
    assert.equal(presentation.cell(choice, 'p:Text'), 'ترجمة يدوية');
    assert.equal(preferences.dataDictionary, undefined);
  } finally {
    if (instance) await act(async () => instance.unmount());
    for (const [key, val] of Object.entries(prior)) {
      if (val === undefined) delete globalThis[key]; else globalThis[key] = val;
    }
  }
});
