import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateBalances, calculateSettlements, sumNetBalances } from '../js/settlement.js';

const members = [
  { id: 'amit', name: 'Amit' },
  { id: 'rahul', name: 'Rahul' },
  { id: 'priya', name: 'Priya' },
];

test('calculates the internship example balances and settlements', () => {
  const group = {
    members,
    expenses: [
      { amountPaise: 90000, paidBy: 'amit', participantIds: ['amit', 'rahul', 'priya'] },
      { amountPaise: 30000, paidBy: 'rahul', participantIds: ['amit', 'rahul', 'priya'] },
    ],
  };
  const balances = calculateBalances(group);
  assert.deepEqual(balances.map((balance) => balance.netPaise), [50000, -10000, -40000]);
  assert.equal(sumNetBalances(balances), 0);
  assert.deepEqual(calculateSettlements(balances), [
    { from: 'rahul', to: 'amit', amountPaise: 10000 },
    { from: 'priya', to: 'amit', amountPaise: 40000 },
  ]);
});

test('distributes leftover paise deterministically and keeps totals balanced', () => {
  const group = {
    members,
    expenses: [{ amountPaise: 10000, paidBy: 'amit', participantIds: ['amit', 'rahul', 'priya'] }],
  };
  const balances = calculateBalances(group);
  assert.deepEqual(balances.map((balance) => balance.sharePaise), [3334, 3333, 3333]);
  assert.deepEqual(balances.map((balance) => balance.netPaise), [6666, -3333, -3333]);
  assert.equal(sumNetBalances(balances), 0);
});

test('supports selected participants and excludes nonparticipants from shares', () => {
  const group = {
    members,
    expenses: [{ amountPaise: 1000, paidBy: 'amit', participantIds: ['amit', 'priya'] }],
  };
  const balances = calculateBalances(group);
  assert.deepEqual(balances.map((balance) => balance.netPaise), [500, 0, -500]);
});

test('single-member expenses and groups with no expenses settle without transfers', () => {
  const oneMember = { members: [members[0]], expenses: [{ amountPaise: 1234, paidBy: 'amit', participantIds: ['amit'] }] };
  assert.equal(calculateBalances(oneMember)[0].netPaise, 0);
  assert.deepEqual(calculateSettlements(calculateBalances(oneMember)), []);
  assert.deepEqual(calculateSettlements(calculateBalances({ members, expenses: [] })), []);
});

test('greedy transfers settle multiple creditors and debtors in at most N - 1 steps', () => {
  const balances = [
    { memberId: 'a', netPaise: 700 },
    { memberId: 'b', netPaise: 300 },
    { memberId: 'c', netPaise: -200 },
    { memberId: 'd', netPaise: -400 },
    { memberId: 'e', netPaise: -400 },
  ];
  const transfers = calculateSettlements(balances);
  assert.ok(transfers.length <= balances.length - 1);
  assert.ok(transfers.every((item) => item.amountPaise > 0));
  const remaining = new Map(balances.map((item) => [item.memberId, item.netPaise]));
  transfers.forEach(({ from, to, amountPaise }) => {
    remaining.set(from, remaining.get(from) + amountPaise);
    remaining.set(to, remaining.get(to) - amountPaise);
  });
  assert.deepEqual([...remaining.values()], [0, 0, 0, 0, 0]);
});

test('ignores stale participant IDs instead of corrupting current member balances', () => {
  const group = {
    members: [members[0]],
    expenses: [{ amountPaise: 500, paidBy: 'amit', participantIds: ['amit', 'deleted-member'] }],
  };
  assert.equal(sumNetBalances(calculateBalances(group)), 0);
});
