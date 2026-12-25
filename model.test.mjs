import test from 'node:test';
import assert from 'node:assert/strict';
import { checkoutFor, checkouts, results } from './mods/herdr-finder/model.js';

const spaces = [{ id:'a', name:'Atlas', folder:'/repo', branch:'search-results' }, { id:'b', name:'billing', folder:'/billing' }];
const agents = [{ space:'a', app:'pi', status:'working' }, { space:'b', status:'idle' }, { space:'b', app:'codex', status:'blocked' }];
const find = q => results(spaces, agents, [], q);

test('fuzzy search across words and fields', () => {
  assert.equal(find('atl sres')[0].id, 'a');
  assert.equal(find('zzzz').length, 0);
});
test('attention, agent and status filters select the right preview', () => {
  assert.equal(find('')[0].agent.app, 'codex');
  assert.equal(find('!').length, 1);
  assert.equal(find('@pi')[0].id, 'a');
  assert.equal(find('@idle')[0].agent.status, 'idle');
  assert.equal(find('@none').length, 0);
});
test('resolve the nearest checkout on the correct machine and distinguish main', () => {
  const trees = checkouts('worktree /repo\0\0worktree /repo/feature\0\0', null);
  const index = new Map(trees.map(t => [t.id, t]));
  assert.equal(checkoutFor({ folder: '/repo/feature/src' }, index).main, false);
  assert.equal(checkoutFor({ folder: '/repo/feature-old' }, index).main, true);
  assert.equal(checkoutFor({ folder: '/repo/feature', machine: 'remote' }, index), undefined);
});

test('deduplicate checkouts per machine, skip stale worktrees', () => {
  const data = 'worktree /repo\0branch refs/heads/main\0\0worktree /new tree\0detached\0\0worktree /old\0prunable missing\0\0';
  const rows = results(spaces, [], [...checkouts(data,null), ...checkouts(data,'remote')], '@none');
  assert.equal(rows.length, 5);
  assert.equal(rows.filter(r => r.name === 'new tree').length, 2);
});
