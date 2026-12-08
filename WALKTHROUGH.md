# Hisaab code walkthrough

This is a quick guide for explaining the project in an internship walkthrough. It describes the implementation, but it does not invent the developer's personal experience or claim that browser tests have been completed.

## Architecture

```text
index.html
  ├─ css/style.css       Layout, responsive rules, themes, focus states
  └─ js/app.js           UI events, validation, rendering, browser actions
       ├─ js/expense-tools.js  Category totals and expense sorting
       ├─ js/storage.js  IDs, initial group, LocalStorage and backup validation
       └─ js/settlement.js  Member balances, paise shares, debt matching

tests/                      Node built-in tests for calculations, sorting, and storage
```

The HTML supplies semantic page structure and labeled forms. The CSS owns visual presentation and mobile breakpoints. The application is JavaScript ES modules and runs from static hosting without a bundler.

## Important state shape

The stored application state is one object:

```js
{
  groups: [
    {
      id: "unique-group-id",
      name: "Goa Trip",
      members: [{ id: "unique-member-id", name: "Amit" }],
      expenses: [{
        id: "unique-expense-id",
        title: "Dinner",
        amountPaise: 90000,
        paidBy: "unique-member-id",
        category: "Food",
        date: "2026-01-01",
        participantIds: ["unique-member-id"]
      }]
    }
  ],
  activeGroupId: "unique-group-id",
  theme: "light"
}
```

Groups own their members and expenses, so switching groups changes the ledger being rendered rather than combining data. IDs connect the payer and participants back to members.

## Functions worth explaining

- `loadState()` in `js/storage.js` reads one LocalStorage entry, validates its general shape, and returns a fresh empty group if storage is missing or invalid. It logs failures and returns a recovery flag so the interface can notify the user.
- `saveState(state)` serializes the whole state in one place. It returns success/failure; the UI reports failed writes instead of pretending they succeeded.
- `parseBackup(text)` in `js/storage.js` parses and validates an imported JSON backup, including unique IDs, valid references, dates, amounts, categories, active group, and theme, before the UI can replace current data.
- `parseAmountToPaise()` in `js/app.js` validates a rupee string with at most two decimal places and converts it to a safe integer number of paise. Calculations do not use floating-point rupees.
- `calculateBalances(group)` in `js/settlement.js` starts each member at zero, credits the payer, and adds shares to participants. Integer division gives equal shares; leftover paise go in the stored participant order.
- `calculateSettlements(balances)` builds debtor and creditor lists, sorts them deterministically, and matches the largest remaining balance on each side by transferring the smaller amount.
- `getCategoryTotals(expenses)` and `sortExpenses(expenses, order)` in `js/expense-tools.js` keep category aggregation and stable sort choices separate from DOM rendering.
- `render()` refreshes the group selector, members, expenses, category chart, balance cards, and settlement recommendations from the active group. Rendered user-entered names and descriptions are assigned with `textContent`, not inserted as HTML.
- `openAppDialog(options)` in `js/app.js` reuses one styled HTML `<dialog>` for names and confirmations. The browser's modal dialog behavior provides focus containment and Escape-to-close; the form adds project-specific validation and confirm/cancel results.
- The backup actions serialize the full persisted state for download and only save a validated imported state after the user confirms replacement.
- The expense form's submit handler validates the title, amount, payer, category, date, and participant selection before changing the group. It reuses an existing expense ID for edits.

## Why balances sum to zero

For every expense, the exact amount in paise is added to the payer's paid total. The same exact amount is distributed to the selected participants. Thus the sum of all `paid − share` values for an expense is zero. Summing across expenses keeps the group's total net balance at zero.

For ₹100.00 (10,000 paise) split three ways, each share starts at 3,333 paise and the remaining one paisa goes to the first selected participant in displayed member order. The resulting shares total 10,000 paise exactly.

## Why settlement uses at most N − 1 transfers

The greedy loop matches one debtor to one creditor. Each transfer is the lesser of their open debt and credit, so at least one side reaches zero and is removed from further consideration. With D debtors and C creditors, at most D + C − 1 matches are needed; D + C is at most the number of members N. Therefore the output has at most N − 1 nonzero transfers. The algorithm is deterministic and efficient, but does not guarantee an absolute minimum transfer count in every case.

## Local run and automated test

Serve the folder using VS Code Live Server or `python -m http.server 8000`, then open `http://localhost:8000`. Opening `index.html` directly as a file may block JavaScript modules in the browser.

Run all tests with `node --test`. The tests use Node's built-in runner and do not add a website runtime dependency. They cover paise arithmetic, settlements, category totals, sorting, LocalStorage recovery, and valid/invalid backups.

## Walkthrough questions and suggested answers

1. **Why use vanilla JavaScript?**  
   The requested application is a static site with no build process. ES modules separate the code while keeping the deployment simple.

2. **Why store paise instead of rupees as decimals?**  
   Integer arithmetic avoids common floating-point rounding surprises in currency calculations.

3. **How is a balance calculated?**  
   Add each member's payments, subtract their assigned shares, and interpret the sign as receive/pay/settled.

4. **How does an equal split handle a remainder?**  
   Divide integer paise evenly, then assign one remaining paisa to each participant from the start of the selected list until none remain.

5. **How does the settlement function work?**  
   It matches an outstanding debtor with a creditor for the smaller of their two remaining amounts and repeats until both sides are cleared.

6. **Why does settlement stay within N − 1 transactions?**  
   Every transfer exhausts at least one debtor or creditor. At most D + C − 1 such matches are needed, where D + C is no larger than N.

7. **Does greedy settlement always use the mathematically fewest transfers?**  
   No. It is a simple deterministic method that clears the balances and obeys the required N − 1 bound, but it does not claim a global minimum for every input.

8. **How is group data kept separate?**  
   Each group object has its own member and expense arrays. Every event reads and updates the currently selected group.

9. **How is data saved?**  
   `saveState()` serializes the centralized state object to the `hisaab.state.v1` LocalStorage key after changes.

10. **What happens if LocalStorage contains invalid JSON?**  
    `loadState()` logs the problem and initializes a clean empty group. The UI shows a recovery notice.

11. **How do you prevent duplicate members?**  
    The form trims names and compares case-insensitively against the current group's members before inserting.

12. **Why can't a member with expenses be deleted?**  
    Existing records reference member IDs as payer or participant. The UI requires those expenses to be removed or edited first, avoiding orphaned ledger references.

13. **How is user text kept safe in the interface?**  
    Dynamic text is added with `textContent` and text nodes, rather than concatenated into HTML markup.

14. **Which tests are automated, and what still needs browser testing?**  
    Node tests cover calculation cases. Persistence, group switching in the UI, responsive behavior, confirmations, clipboard, and CSV should also be checked manually in a browser.

15. **What would you improve next?**  
    Answer from your own priorities and testing. Potential directions include accessibility review with assistive technology, undo, and a secure synchronization model.

## Personal reflection worksheet

Write this in your own words after completing and testing the project:

- The part I worked on most was…
- One real challenge I faced was…
- I investigated it by…
- I fixed it by…
- I verified the change by…
- I learned…
- If I had more time, I would…
