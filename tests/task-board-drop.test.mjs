import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';

registerHooks({resolve(specifier, context, next) {
  if (specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier)) {
    const url = new URL(specifier + '.ts', context.parentURL);
    if (existsSync(fileURLToPath(url))) return {url:url.href, shortCircuit:true};
  }
  return next(specifier, context);
}});
const { dropBoardTasks, taskBoardBlockedTargets } = await import('../src/domain/trees/task-board-drop.ts');
const { orderedTaskStages } = await import('../src/domain/trees/task-stages.ts');
const { children } = await import('../src/domain/trees/model.ts');
const stages = orderedTaskStages(undefined);
const item = (id, order, status='todo', parentId=null) => ({
  id, order, status, parentId, kind:'item', name:id, done:status==='done', color:'#557711', props:[], image:'', description:'',
});
const fixtures = () => [
  item('a',0), item('b',1), item('c',2,'done'), item('d',3,'inProgress'), item('a-child',0,'inProgress','a'),
];
const ids = (nodes, parent=null) => children(nodes,parent).map(n=>n.id);

test('a stage-background drop changes stage without moving the task or its subtree', () => {
  const original=fixtures();
  const next=dropBoardTasks(original,new Set(['a']),stages,{stageId:'done'});
  assert.equal(next.find(n=>n.id==='a').status,'done');
  assert.equal(next.find(n=>n.id==='a').done,true);
  assert.equal(next.find(n=>n.id==='a-child').status,'inProgress');
  assert.deepEqual(ids(next),ids(original));
  assert.deepEqual(ids(next,'a'),['a-child']);
  assert.equal(dropBoardTasks(original,new Set(['a']),stages,{stageId:'todo'}),original);
});

test('card edges reorder within a stage and permit reordering while changing stage', () => {
  const original=fixtures();
  const same=dropBoardTasks(original,new Set(['b']),stages,{stageId:'todo',cardId:'a',zone:'before'});
  assert.deepEqual(ids(same),['b','a','c','d']);
  assert.equal(same.find(n=>n.id==='b').status,'todo');
  const next=dropBoardTasks(original,new Set(['a']),stages,{stageId:'done',cardId:'c',zone:'after'});
  assert.deepEqual(ids(next),['b','c','a','d']);
  assert.equal(next.find(n=>n.id==='a').status,'done');
});

test('drop into a card nests one or several branches and changes the selected tasks only', () => {
  const original=fixtures();
  const same=dropBoardTasks(original,new Set(['a']),stages,{stageId:'todo',cardId:'b',zone:'inside'});
  assert.deepEqual(ids(same,'b'),['a']);
  assert.deepEqual(ids(same,'a'),['a-child']);
  const next=dropBoardTasks(original,new Set(['a','a-child','b']),stages,{stageId:'done',cardId:'c',zone:'inside'});
  assert.deepEqual(ids(next,'c'),['a','b']);
  assert.deepEqual(ids(next,'a'),['a-child']);
  assert.ok(next.filter(n=>['a','a-child','b'].includes(n.id)).every(n=>n.status==='done'));
});

test('self/descendant and stale destinations are rejected without relocating elsewhere', () => {
  const original=fixtures(), selected=new Set(['a']);
  assert.deepEqual([...taskBoardBlockedTargets(original,selected)],['a','a-child']);
  for (const target of [
    {stageId:'todo',cardId:'a',zone:'after'},
    {stageId:'inProgress',cardId:'a-child',zone:'inside'},
    {stageId:'todo',cardId:'c',zone:'inside'},
    {stageId:'missing'},
  ]) assert.equal(dropBoardTasks(original,selected,stages,target),original);
});

test('automatic count respects usable width and never falls below one or above eight', async () => {
  const { visibleTaskBoardSlots } = await import('../src/features/tree-editor/hooks/useTaskBoardOrientation.ts');
  assert.equal(visibleTaskBoardSlots(300,12,'rows'),1);
  assert.equal(visibleTaskBoardSlots(720,12,'rows'),3);
  assert.equal(visibleTaskBoardSlots(720,12,'columns'),2);
  assert.equal(visibleTaskBoardSlots(0,12,'columns'),1);
  assert.equal(visibleTaskBoardSlots(9000,12,'columns'),8);
});
