const CATEGORIES = ['Food', 'Travel', 'Shopping', 'Entertainment', 'Rent', 'Other'];

export function getCategoryTotals(expenses) {
  const totals = new Map(CATEGORIES.map((category) => [category, 0]));
  for (const expense of expenses) {
    if (totals.has(expense.category)) {
      totals.set(expense.category, totals.get(expense.category) + expense.amountPaise);
    }
  }
  return CATEGORIES
    .map((category) => ({ category, amountPaise: totals.get(category) }))
    .filter((item) => item.amountPaise > 0)
    .sort((a, b) => b.amountPaise - a.amountPaise || CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category));
}

export function sortExpenses(expenses, order) {
  const comparators = {
    newest: (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id),
    oldest: (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id),
    highest: (a, b) => b.amountPaise - a.amountPaise || b.date.localeCompare(a.date) || b.id.localeCompare(a.id),
    lowest: (a, b) => a.amountPaise - b.amountPaise || a.date.localeCompare(b.date) || a.id.localeCompare(b.id),
  };
  const compare = comparators[order] ?? comparators.newest;
  return [...expenses].sort(compare);
}
