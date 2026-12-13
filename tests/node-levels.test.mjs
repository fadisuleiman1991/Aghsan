import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import test from "node:test";

registerHooks({ resolve(s, c, next) {
  if (s.startsWith(".") && !/\.[a-z]+$/i.test(s)) {
    const file = new URL(s + ".ts", c.parentURL);
    if (existsSync(fileURLToPath(file))) return { url: file.href, shortCircuit: true };
  }
  return next(s, c);
} });
const { defaultNodeLevels, levelIdFor, nodeLevelRules, partitionLevelCards, validateNodeLevels, validateRankedTree } = await import('../src/domain/trees/node-levels.ts');
const { messages } = await import('../src/shared/i18n/translations.ts');

const schema = validateNodeLevels([
  { id: 'category', label: 'نظام' },
  { id: 'project', label: 'مشروع' },
  { id: 'item', label: 'مهمة' },
  { id: 'subtask', label: 'مهمة فرعية' },
]);
const system = { id: 'a', parentId: null, kind: 'category' };
const project = { id: 'b', parentId: 'a', kind: 'category', levelId: 'project' };
const task = { id: 'c', parentId: 'b', kind: 'item' };
const subtask = { id: 'd', parentId: 'c', kind: 'item', levelId: 'subtask' };

test('default legacy nodes preserve IDs and roles', () => {
  assert.deepEqual(validateNodeLevels(defaultNodeLevels), defaultNodeLevels);
  assert.equal(levelIdFor(task), 'item');
  assert.equal(nodeLevelRules().role('category'), 'category');
  validateRankedTree([system, { ...task, parentId: 'a' }], defaultNodeLevels);
});
test('renaming does not change order or role; tasks use item as the boundary', () => {
  validateRankedTree([system, project, task, subtask], schema);
  assert.equal(nodeLevelRules(schema).role('project'), 'category');
  assert.equal(nodeLevelRules(schema).role('subtask'), 'item');
});
test('no move or reorder may place a higher level below a lower level', () => {
  assert.throws(() => validateRankedTree([system, project, task, {...subtask, parentId: null}, {...task, id:'e', parentId: 'd'}], schema), { message: messages.invalidParentLevel });
  const swapped = validateNodeLevels([schema[1], schema[0], schema[2], schema[3]]);
  assert.throws(() => validateRankedTree([system, project, task, subtask], swapped), { message: messages.invalidParentLevel });
});
test('the rule permits same-level branches and skipping intermediate levels', () => {
  validateRankedTree([system, {...task, parentId: 'a'}, {...task, id: 'e', parentId: 'c'}], schema);
});
test('unknown level, duplicate level, deleted used level and changed role are rejected', () => {
  assert.throws(() => validateNodeLevels([...schema, schema[0]]), { message: messages.invalidLevelId });
  assert.throws(() => validateRankedTree([system, project], schema.filter(x => x.id !== 'project')), { message: messages.invalidNodeLevel });
  assert.throws(() => validateRankedTree([{ ...subtask, parentId: null, kind: 'category' }], schema), { message: messages.invalidNodeLevel });
});
test('mixed scopes keep containers in grid and item rows in the task board', () => {
  const scope = [project, {...task, parentId:'a'}];
  const result = partitionLevelCards(scope, true);
  assert.deepEqual(result.grid, [project]);
  assert.deepEqual(result.board, [scope[1]]);
  assert.deepEqual(partitionLevelCards(scope, false), { grid: scope, board: [] });
});
