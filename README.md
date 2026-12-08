# Hisaab — Split Expenses. Simplify Friendships.

Hisaab is a responsive, browser-based expense splitter for friends, roommates, students, and travel groups. Add group members and shared expenses to see each person's paid amount, share, net balance, and suggested transfers. The site uses HTML, CSS, and vanilla JavaScript; it needs no build process, account, server, or external database.

## Internship context

This project was created for the Ascent Labs Web Development and Designing internship, Level 2 Task 1: **“Hisaab: Split Expenses With Your Squad.”** It is a portfolio-ready implementation of the requested expense splitting and multiple-groups functionality. Evaluation results are determined by the internship reviewer; this README does not claim a score or deployment.

## Features

- Create, rename, switch between, and delete independent groups.
- Add, edit, and remove members; duplicate and blank names are rejected.
- A member connected to an expense cannot be removed until that expense is edited or deleted.
- Add, edit, and delete expenses in rupees, with payer, date, category, and selected split participants.
- Split amounts evenly in integer paise; any remainder paise are assigned in displayed member order.
- View per-person total paid, expense share, net balance, receive/pay status, and a balance-zero check.
- Get deterministic greedy settlement suggestions, capped at N − 1 transfers.
- Search, filter, and sort expense history; export the active group's expenses as CSV; and copy settlement suggestions.
- View a lightweight SVG doughnut chart of spending by category, with amounts and percentages.
- Export a complete JSON backup or validate and restore one, including groups, members, expenses, active group, and theme.
- Use styled, keyboard-accessible modal dialogs for edits and destructive confirmations.
- Toggle light/dark theme, load optional demo data, and reset all locally saved state with confirmation.
- Responsive layout, keyboard focus styling, accessible form labels, reduced-motion support, and safe text rendering.

## Technology

- HTML5, CSS3, and vanilla JavaScript ES modules
- Browser LocalStorage
- Node's built-in test runner for calculation tests (Node is not required to use the website)
- Google Fonts are requested for DM Sans and Manrope; system font fallbacks are included

## Project structure

```text
AscentLabs_Hisaab/
├── assets/
│   └── favicon.svg
├── css/
│   └── style.css
├── js/
│   ├── expense-tools.js
│   ├── app.js
│   ├── settlement.js
│   └── storage.js
├── tests/
│   ├── expense-tools.test.js
│   ├── settlement.test.js
│   └── storage.test.js
├── index.html
├── package.json
├── README.md
└── WALKTHROUGH.md
```

## Run locally

The app is static, but ES modules should be served over HTTP rather than opened as a `file://` URL. From the project folder, choose one:

1. In VS Code, install/use the Live Server extension and open `index.html` with **Open with Live Server**.
2. With Python installed, run `python -m http.server 8000` and visit `http://localhost:8000`.
3. With Node installed, run `npx serve .` and open the local address it prints.

No dependency installation or compilation is needed. Stop a local server with Ctrl+C in its terminal.

## Using Hisaab

1. Start in the default empty **My squad** group, or create another group from the top group bar.
2. Add each participant by name. Names must be unique within that group.
3. Enter an expense title, amount (up to two decimal places), category, payer, and date. Choose everyone who shares the expense.
4. Choose **Add expense**. Edit an item from history to update it; deleting asks for confirmation.
5. Review the balances and suggested transfers below the history. Use the group selector to switch between independent ledgers.
6. Use **Load demo group** to create a separate example group without changing current group data.
7. Search, filter, or sort expense history. The category chart updates with the active group's expenses.
8. Use **Export backup** to download the complete app state. Choose **Import backup** and confirm replacement to restore a previously exported JSON file.

Deleting the active group removes its expenses and members too. Deleting the last group creates a fresh empty group. **Reset data** clears all Hisaab groups and preferences from this browser after confirmation.

Editing names and confirming destructive actions use styled custom dialogs. Press Escape or choose **Cancel** to leave a dialog without applying the action. Backup imports are checked for valid JSON, unique IDs, valid group/member/expense data, and working payer/participant references before existing data can be replaced.

Expense history can be sorted newest-first, oldest-first, by highest amount, or by lowest amount. Sorting applies together with the existing search and category filters. The category chart totals expenses in the active group (not the currently filtered table) and displays each category's amount and share of group spending.

## Balance calculation

All amounts are stored and calculated as integer paise. For each expense, the payer is credited the full amount. The amount is divided by the number of selected participants using integer division; remainder paise are given one each to the first selected participants in the displayed member order. Each member's net is:

```text
Net balance = total paid − total expense share
```

A positive number means the member should receive money, a negative number means they owe money, and zero means settled. Since every expense's complete amount is credited and split, member net balances sum to zero. The dashboard also shows this sum as a check.

For example, ₹100.00 split three ways gives shares of ₹33.34, ₹33.33, and ₹33.33. Assigning the extra paisa deterministically avoids losing or inventing value.

## Greedy settlement algorithm

`js/settlement.js` collects negative balances as debtors and positive balances as creditors. It sorts each list by remaining absolute amount, then repeatedly transfers the smaller of one debtor's amount and one creditor's amount. At least one of those two amounts is exhausted each iteration, so a transfer is never zero and no more than `D + C − 1` transfers are needed (`D` debtors, `C` creditors). Since `D + C` cannot exceed the group's member count `N`, this is at most `N − 1` transfers.

This is a simple efficient debt simplifier. It is **not** a claim that the greedy method always achieves the mathematical minimum number of transfers for every possible balance set.

### Worked example

Members: Amit, Rahul, and Priya.

| Expense | Paid by | Amount | Split |
|---|---|---:|---|
| Food | Amit | ₹900.00 | All three |
| Travel | Rahul | ₹300.00 | All three |

Total shares are ₹400 each. Amit paid ₹900 and has a **+₹500.00** balance; Rahul paid ₹300 and has a **−₹100.00** balance; Priya paid ₹0 and has a **−₹400.00** balance. Suggested transfers:

- Rahul pays Amit ₹100.00.
- Priya pays Amit ₹400.00.

The group balances add to zero and the two suggested transfers are within the `N − 1` bound.

## LocalStorage and privacy

The centralized helpers in `js/storage.js` load and save the complete state under `hisaab.state.v1`. State includes groups and their members/expenses, the active group ID, and the theme. A new browser gets an empty starter group; malformed or unreadable saved data is logged and replaced in memory with a fresh empty group, with a visible warning.

LocalStorage is specific to a browser profile and device. It does not synchronize between people, browsers, or devices; clearing browser site data removes the saved ledger. This project has no account, cloud backup, or encryption layer.

## Testing

With Node.js 18 or newer, run:

```sh
node --test
```

Or, if npm scripts are enabled:

```sh
npm test
```

The automated tests cover the worked example, paise remainder distribution, selected participants, empty and one-person groups, multiple debtors/creditors, transfer count, category totals, sorting, LocalStorage recovery, and backup validation. Browser workflows such as keyboard operation of dialogs, file downloads/uploads, theme appearance, and responsive layout still need manual verification in a browser.

## GitHub Pages deployment

1. Create a public GitHub repository named `AscentLabs_Hisaab`.
2. Add and push this project directory's files to the repository root.
3. In repository **Settings → Pages**, choose deployment from the `main` branch and `/ (root)` (or use the repository's preferred Pages workflow).
4. Wait for GitHub Pages to publish and open the URL GitHub provides. Do not write a deployment URL here until it exists and has been verified.
5. Test the published URL on desktop and a mobile viewport. Do not commit browser data or personal expense information.

All site references are relative, and no build step is needed. The external Google Fonts import is optional and falls back to local system fonts when unavailable.

## Sample output

```text
Amit   +₹500.00   to receive
Rahul  −₹100.00   to pay
Priya  −₹400.00   to pay

Rahul pays Amit ₹100.00
Priya pays Amit ₹400.00
Group balance check: ₹0.00
```

## Screenshots

Add your own screenshots after running the finished application. Do not present placeholders as real captures.

- Desktop dashboard: `<!-- Add a genuine screenshot here, e.g. ![Hisaab desktop dashboard](screenshots/desktop.png) -->`
- Mobile dashboard: `<!-- Add a genuine screenshot here, e.g. ![Hisaab mobile dashboard](screenshots/mobile.png) -->`

## Submission checklist

- [ ] Public GitHub repository named `AscentLabs_Hisaab`.
- [ ] Complete README and a working GitHub Pages deployment.
- [ ] Test the app at desktop and mobile sizes.
- [ ] Capture up to four optional genuine portfolio screenshots.
- [ ] Prepare a LinkedIn post with screenshots or a demo video; tag Ascent Labs and include `#AscentLabs`.
- [ ] Write an honest personal reflection based on your own experience.
- [ ] Practice the code walkthrough using [WALKTHROUGH.md](./WALKTHROUGH.md).
- [ ] Submit manually during the scheduled submission week.

### Reflection template

Use your own actual experience to answer these before writing a reflection:

- What parts did you personally implement or change?
- What was the most challenging bug or design decision you encountered?
- What evidence showed that your fix worked?
- What did you learn about JavaScript, paise arithmetic, storage, or responsive UI?
- What would you improve with more time?
- What did you test yourself, and what remains unverified?

## Known limitations and future improvements

- Data is local to one browser profile and does not sync or support collaboration.
- Data remains local to one browser profile; backups must be moved and restored manually.
- There is no authentication or multi-currency support.
- LocalStorage availability and quota depend on browser settings.
- Future improvements could include shareable read-only exports, undo, accessibility testing with assistive technology, and optional encrypted backup.

The app does not publish to GitHub, LinkedIn, or an internship portal automatically.
