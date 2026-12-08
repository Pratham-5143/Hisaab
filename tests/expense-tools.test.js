import test from 'node:test';
import assert from 'node:assert/strict';
import { getCategoryTotals, sortExpenses } from '../js/expense-tools.js';

const expenses = [
  { id: 'a', category: 'Food', amountPaise: 10000, date: '2026-01-02' },
  { id: 'b', category: 'Travel', amountPaise: 25000, date: '2026-01-01' },
  { id: 'c', category: 'Food', amountPaise: 5000, date: '2026-01-03' },
];

test('aggregates chart category amounts in paise', () => {
  assert.deepEqual(getCategoryTotals(expenses), [
    { category: 'Travel', amountPaise: 25000 },
    { category: 'Food', amountPaise: 15000 },
  ]);
  assert.deepEqual(getCategoryTotals([]), []);
});

test('sorts expenses by date or amount without mutating the source array', () => {
  assert.deepEqual(sortExpenses(expenses, 'newest').map((item) => item.id), ['c', 'a', 'b']);
  assert.deepEqual(sortExpenses(expenses, 'oldest').map((item) => item.id), ['b', 'a', 'c']);
  assert.deepEqual(sortExpenses(expenses, 'highest').map((item) => item.id), ['b', 'a', 'c']);
  assert.deepEqual(sortExpenses(expenses, 'lowest').map((item) => item.id), ['c', 'a', 'b']);
  assert.deepEqual(expenses.map((item) => item.id), ['a', 'b', 'c']);
});

test('uses newest-first as a safe fallback for an unknown sort order', () => {
  assert.deepEqual(sortExpenses(expenses, 'unknown').map((item) => item.id), ['c', 'a', 'b']);
});
