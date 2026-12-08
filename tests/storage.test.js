import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createGroup, getStorageKey, loadState, parseBackup, saveState } from '../js/storage.js';

const originalLocalStorage = globalThis.localStorage;
let storedValues;

beforeEach(() => {
  storedValues = new Map();
  globalThis.localStorage = {
    getItem: (key) => storedValues.get(key) ?? null,
    setItem: (key, value) => storedValues.set(key, String(value)),
  };
});

afterEach(() => {
  if (originalLocalStorage === undefined) delete globalThis.localStorage;
  else globalThis.localStorage = originalLocalStorage;
});

test('starts with one empty group when there is no saved state', () => {
  const { state, recovered } = loadState();
  assert.equal(recovered, false);
  assert.equal(state.groups.length, 1);
  assert.equal(state.groups[0].members.length, 0);
  assert.equal(state.groups[0].expenses.length, 0);
  assert.equal(state.activeGroupId, state.groups[0].id);
});

test('saves and restores separate group state', () => {
  const state = { groups: [createGroup('Flatmates')], activeGroupId: null, theme: 'dark' };
  state.activeGroupId = state.groups[0].id;
  state.groups[0].members.push({ id: 'member-1', name: 'Amit' });

  assert.equal(saveState(state), true);
  assert.ok(storedValues.has(getStorageKey()));
  assert.deepEqual(loadState(), { state, recovered: false });
});

test('recovers safely from corrupted JSON', () => {
  storedValues.set(getStorageKey(), '{not valid json');
  const errorLogger = console.error;
  console.error = () => {};
  try {
    const { state, recovered } = loadState();
    assert.equal(recovered, true);
    assert.equal(state.groups.length, 1);
    assert.equal(state.groups[0].members.length, 0);
  } finally {
    console.error = errorLogger;
  }
});

test('parses a complete backup and preserves groups and preferences', () => {
  const group = createGroup('Flatmates');
  const member = { id: 'member-1', name: 'Amit' };
  group.members.push(member);
  group.expenses.push({
    id: 'expense-1',
    title: 'Groceries',
    amountPaise: 12550,
    paidBy: member.id,
    category: 'Food',
    date: '2026-12-01',
    participantIds: [member.id],
  });
  const backup = { groups: [group], activeGroupId: group.id, theme: 'dark' };

  assert.deepEqual(parseBackup(JSON.stringify(backup)), backup);
});

test('rejects invalid JSON and backups with broken member references', () => {
  assert.throws(() => parseBackup('{broken'), /not valid JSON/);

  const group = createGroup('Flatmates');
  group.members.push({ id: 'member-1', name: 'Amit' });
  group.expenses.push({
    id: 'expense-1',
    title: 'Groceries',
    amountPaise: 12550,
    paidBy: 'missing-member',
    category: 'Food',
    date: '2026-12-01',
    participantIds: ['member-1'],
  });
  assert.throws(
    () => parseBackup(JSON.stringify({ groups: [group], activeGroupId: group.id, theme: 'light' })),
    /invalid groups, members, expenses, or preferences/,
  );
});

test('rejects duplicate IDs, invalid dates, and an unknown active group', () => {
  const group = createGroup('Flatmates');
  group.members.push({ id: 'same-id', name: 'Amit' });
  group.expenses.push({
    id: 'same-id',
    title: 'Groceries',
    amountPaise: 12550,
    paidBy: 'same-id',
    category: 'Food',
    date: '2026-02-30',
    participantIds: ['same-id'],
  });
  const backup = { groups: [group], activeGroupId: group.id, theme: 'light' };

  assert.throws(() => parseBackup(JSON.stringify(backup)), /invalid groups, members, expenses, or preferences/);
  group.expenses[0].id = 'expense-1';
  group.expenses[0].date = '2026-12-01';
  assert.throws(
    () => parseBackup(JSON.stringify({ ...backup, activeGroupId: 'missing-group' })),
    /invalid groups, members, expenses, or preferences/,
  );
});
