export function calculateBalances(group) {
  const balances = new Map(group.members.map((member) => [member.id, {
    memberId: member.id,
    paidPaise: 0,
    sharePaise: 0,
    netPaise: 0,
  }]));

  for (const expense of group.expenses) {
    const payer = balances.get(expense.paidBy);
    if (!payer) continue;
    payer.paidPaise += expense.amountPaise;

    const participants = expense.participantIds
      .filter((memberId) => balances.has(memberId));
    if (participants.length === 0) continue;
    const baseShare = Math.floor(expense.amountPaise / participants.length);
    const leftoverPaise = expense.amountPaise % participants.length;

    participants.forEach((memberId, index) => {
      balances.get(memberId).sharePaise += baseShare + (index < leftoverPaise ? 1 : 0);
    });
  }

  for (const balance of balances.values()) {
    balance.netPaise = balance.paidPaise - balance.sharePaise;
  }
  return [...balances.values()];
}

export function calculateSettlements(balances) {
  const debtors = balances
    .filter((balance) => balance.netPaise < 0)
    .map((balance) => ({ memberId: balance.memberId, remaining: -balance.netPaise }))
    .sort((a, b) => a.remaining - b.remaining || a.memberId.localeCompare(b.memberId));
  const creditors = balances
    .filter((balance) => balance.netPaise > 0)
    .map((balance) => ({ memberId: balance.memberId, remaining: balance.netPaise }))
    .sort((a, b) => a.remaining - b.remaining || a.memberId.localeCompare(b.memberId));
  const transactions = [];
  let debtorIndex = 0;
  let creditorIndex = 0;

  while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
    const debtor = debtors[debtorIndex];
    const creditor = creditors[creditorIndex];
    const amountPaise = Math.min(debtor.remaining, creditor.remaining);

    if (amountPaise > 0) {
      transactions.push({ from: debtor.memberId, to: creditor.memberId, amountPaise });
    }
    debtor.remaining -= amountPaise;
    creditor.remaining -= amountPaise;
    if (debtor.remaining === 0) debtorIndex += 1;
    if (creditor.remaining === 0) creditorIndex += 1;
  }

  return transactions;
}

export function sumNetBalances(balances) {
  return balances.reduce((sum, balance) => sum + balance.netPaise, 0);
}
