import { calculateBalances, calculateSettlements, sumNetBalances } from './settlement.js';
import { getCategoryTotals, sortExpenses } from './expense-tools.js';
import { createGroup, createId, loadState, parseBackup, saveState } from './storage.js';

const CATEGORIES = ['Food', 'Travel', 'Shopping', 'Entertainment', 'Rent', 'Other'];
const AVATAR_COLORS = [
  ['#e7f5ef', '#148365'], ['#edf1fb', '#687fb2'], ['#fff0e7', '#b87448'],
  ['#f1ecfb', '#8069b4'], ['#e9f4f7', '#4c8794'], ['#fbeaf0', '#b45b7e'],
];
const CATEGORY_COLORS = {
  Food: '#148365',
  Travel: '#4f83c2',
  Shopping: '#d58a45',
  Entertainment: '#8a6ac2',
  Rent: '#c45d74',
  Other: '#84928b',
};
const { state, recovered } = loadState();
let appState = state;
let toastTimer;

const $ = (selector) => document.querySelector(selector);
const elements = {
  groupSelect: $('#group-select'),
  groupName: $('#active-group-name'),
  groupBreadcrumb: $('#active-group-breadcrumb'),
  groupCreateForm: $('#group-create-form'),
  newGroupName: $('#new-group-name'),
  memberForm: $('#member-form'),
  memberName: $('#member-name'),
  memberList: $('#member-list'),
  memberCount: $('#member-count-pill'),
  memberSummary: $('#total-members'),
  expenseForm: $('#expense-form'),
  expenseTable: $('#expense-table-body'),
  expenseEmpty: $('#expense-empty'),
  participantList: $('#participant-list'),
  participantCount: $('#participant-count'),
  paidBy: $('#expense-form [name="paidBy"]'),
  totalExpenses: $('#total-expenses'),
  expenseCount: $('#expense-count'),
  settlementCount: $('#settlement-count'),
  balanceList: $('#balance-list'),
  balanceCheck: $('#balance-check'),
  settlementList: $('#settlement-list'),
  categoryChartEmpty: $('#category-chart-empty'),
  categoryChartContent: $('#category-chart-content'),
  categoryDonut: $('#category-donut'),
  categoryDonutSegments: $('#category-donut-segments'),
  categoryChartTotal: $('#category-chart-total'),
  categoryChartLegend: $('#category-chart-legend'),
  dialog: $('#app-dialog'),
  dialogForm: $('#custom-dialog-form'),
  dialogTitle: $('#dialog-title'),
  dialogDescription: $('#dialog-description'),
  dialogInputLabel: $('#dialog-input-label'),
  dialogInputLabelText: $('#dialog-input-label-text'),
  dialogInput: $('#dialog-input'),
  dialogError: $('#dialog-error'),
  dialogCancelButton: $('#dialog-cancel-button'),
  dialogConfirmButton: $('#dialog-confirm-button'),
  backupFileInput: $('#backup-file-input'),
  toastRegion: $('#toast-region'),
};

let dialogResolver;
let dialogValidator;
let dialogResult;

function activeGroup() {
  return appState.groups.find((group) => group.id === appState.activeGroupId) ?? null;
}

function escapeCsv(value) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

function formatMoney(paise, { signed = false } = {}) {
  const sign = paise < 0 ? '−' : (signed && paise > 0 ? '+' : '');
  const absolute = Math.abs(paise);
  return `${sign}₹${Math.floor(absolute / 100).toLocaleString('en-IN')}.${String(absolute % 100).padStart(2, '0')}`;
}

function parseAmountToPaise(value) {
  const trimmed = value.trim();
  if (!/^(?:\d+)(?:\.\d{1,2})?$/.test(trimmed)) return null;
  const [rupees, fraction = ''] = trimmed.split('.');
  const amount = Number(rupees) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}

function getMember(group, memberId) {
  return group.members.find((member) => member.id === memberId);
}

function avatarFor(name, sizeIndex = 0) {
  const avatar = document.createElement('span');
  avatar.className = 'avatar';
  avatar.textContent = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  const [background, foreground] = AVATAR_COLORS[sizeIndex % AVATAR_COLORS.length];
  avatar.style.setProperty('--avatar-bg', background);
  avatar.style.setProperty('--avatar-fg', foreground);
  avatar.setAttribute('aria-hidden', 'true');
  return avatar;
}

function showToast(message, isError = false) {
  clearTimeout(toastTimer);
  const toast = document.createElement('div');
  toast.className = `toast${isError ? ' error' : ''}`;
  toast.textContent = message;
  elements.toastRegion.replaceChildren(toast);
  toastTimer = setTimeout(() => toast.remove(), 3400);
}

function openAppDialog({
  title,
  description,
  inputLabel = '',
  value = '',
  maxLength = 60,
  confirmLabel = 'Confirm',
  destructive = false,
  validate = null,
}) {
  if (elements.dialog.open) return Promise.resolve(null);
  elements.dialogTitle.textContent = title;
  elements.dialogDescription.textContent = description;
  elements.dialogInputLabelText.textContent = inputLabel;
  elements.dialogInputLabel.classList.toggle('is-hidden', !inputLabel);
  elements.dialogInput.value = value;
  elements.dialogInput.maxLength = maxLength;
  elements.dialogInput.removeAttribute('aria-invalid');
  elements.dialogError.textContent = '';
  elements.dialogConfirmButton.textContent = confirmLabel;
  elements.dialogConfirmButton.classList.toggle('button-danger', destructive);
  elements.dialog.returnValue = '';
  dialogValidator = validate;
  dialogResult = true;

  return new Promise((resolve) => {
    dialogResolver = resolve;
    elements.dialog.showModal();
    if (inputLabel) elements.dialogInput.focus();
    else elements.dialogCancelButton.focus();
  });
}

elements.dialogForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const hasInput = !elements.dialogInputLabel.classList.contains('is-hidden');
  const value = hasInput ? elements.dialogInput.value.trim() : true;
  if (hasInput && !value) {
    elements.dialogInput.setAttribute('aria-invalid', 'true');
    elements.dialogError.textContent = 'This field cannot be empty.';
    elements.dialogInput.focus();
    return;
  }
  const validationMessage = hasInput ? dialogValidator?.(value) : '';
  if (validationMessage) {
    elements.dialogInput.setAttribute('aria-invalid', 'true');
    elements.dialogError.textContent = validationMessage;
    elements.dialogInput.focus();
    return;
  }
  dialogResult = value;
  elements.dialog.close('confirm');
});

elements.dialogInput.addEventListener('input', () => {
  elements.dialogInput.removeAttribute('aria-invalid');
  elements.dialogError.textContent = '';
});

elements.dialogCancelButton.addEventListener('click', () => elements.dialog.close('cancel'));
elements.dialog.addEventListener('close', () => {
  const result = elements.dialog.returnValue === 'confirm' ? dialogResult : null;
  const resolve = dialogResolver;
  dialogResolver = null;
  dialogValidator = null;
  resolve?.(result);
});

function persistAndRender(message) {
  const saved = saveState(appState);
  render();
  if (!saved) showToast('Could not save your changes. Check browser storage settings.', true);
  else if (message) showToast(message);
}

function renderGroups() {
  elements.groupSelect.replaceChildren();
  for (const group of appState.groups) {
    const option = document.createElement('option');
    option.value = group.id;
    option.textContent = group.name;
    option.selected = group.id === appState.activeGroupId;
    elements.groupSelect.append(option);
  }
  elements.groupSelect.disabled = appState.groups.length < 2;
  const group = activeGroup();
  const groupName = group?.name ?? 'No groups yet';
  elements.groupName.textContent = groupName;
  elements.groupBreadcrumb.textContent = groupName;
}

function renderMembers(group) {
  elements.memberList.replaceChildren();
  elements.memberCount.textContent = String(group.members.length);
  elements.memberSummary.textContent = String(group.members.length);
  if (!group.members.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    const title = document.createElement('strong');
    title.textContent = 'Your squad starts here';
    const message = document.createElement('p');
    message.textContent = 'Add the people sharing this group’s expenses.';
    empty.append(title, message);
    elements.memberList.append(empty);
    return;
  }

  group.members.forEach((member, index) => {
    const row = document.createElement('div');
    row.className = 'member-row';
    const main = document.createElement('div');
    main.className = 'member-main';
    main.append(avatarFor(member.name, index));
    const label = document.createElement('div');
    const name = document.createElement('span');
    name.className = 'member-name';
    name.textContent = member.name;
    const meta = document.createElement('span');
    meta.className = 'member-meta';
    meta.textContent = 'Group member';
    label.append(name, meta);
    main.append(label);
    const actions = document.createElement('div');
    actions.className = 'row-actions';
    actions.append(actionButton('Edit', 'edit-member', member.id), actionButton('Remove', 'delete-member', member.id, true));
    row.append(main, actions);
    elements.memberList.append(row);
  });
}

function actionButton(label, action, id, isDelete = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `row-action${isDelete ? ' delete' : ''}`;
  button.dataset.action = action;
  button.dataset.id = id;
  button.textContent = label;
  button.setAttribute('aria-label', `${label} ${action.includes('member') ? 'member' : 'expense'}`);
  return button;
}

function renderParticipantOptions(group, selectedIds = null) {
  elements.participantList.replaceChildren();
  elements.paidBy.replaceChildren();
  const payerPlaceholder = document.createElement('option');
  payerPlaceholder.value = '';
  payerPlaceholder.textContent = group.members.length ? 'Choose a member' : 'Add members first';
  elements.paidBy.append(payerPlaceholder);

  group.members.forEach((member) => {
    const payerOption = document.createElement('option');
    payerOption.value = member.id;
    payerOption.textContent = member.name;
    elements.paidBy.append(payerOption);

    const label = document.createElement('label');
    label.className = 'participant-option';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.name = 'participants';
    checkbox.value = member.id;
    checkbox.checked = selectedIds ? selectedIds.includes(member.id) : true;
    const text = document.createElement('span');
    text.textContent = member.name;
    label.append(checkbox, text);
    elements.participantList.append(label);
  });

  const hasMembers = group.members.length > 0;
  elements.paidBy.disabled = !hasMembers;
  elements.participantCount.textContent = `${elements.participantList.querySelectorAll('input:checked').length} selected`;
  elements.expenseForm.querySelectorAll('input, select, button[type="submit"]').forEach((input) => {
    if (input.name !== 'expenseId') input.disabled = !hasMembers;
  });
  $('#select-all-participants').disabled = !hasMembers;
  $('#clear-participants').disabled = !hasMembers;
}

function renderExpenses(group) {
  elements.expenseTable.replaceChildren();
  const search = $('#expense-search').value.trim().toLocaleLowerCase();
  const category = $('#category-filter').value;
  const expenses = sortExpenses(group.expenses
    .filter((expense) => (!category || expense.category === category)
      && (!search || `${expense.title} ${expense.category} ${getMember(group, expense.paidBy)?.name ?? ''}`.toLocaleLowerCase().includes(search))),
  $('#expense-sort').value);

  for (const expense of expenses) {
    const row = document.createElement('tr');
    const titleCell = document.createElement('td');
    const titleWrap = document.createElement('div');
    titleWrap.className = 'expense-title-cell';
    const dot = document.createElement('span');
    dot.className = 'category-dot';
    dot.textContent = ({ Food: '✳', Travel: '↗', Shopping: '◇', Entertainment: '♫', Rent: '⌂', Other: '•' })[expense.category];
    dot.setAttribute('aria-hidden', 'true');
    const titleText = document.createElement('div');
    const title = document.createElement('span');
    title.className = 'expense-title';
    title.textContent = expense.title;
    const subtitle = document.createElement('span');
    subtitle.className = 'expense-subtitle';
    subtitle.textContent = `${expense.participantIds.length} ${expense.participantIds.length === 1 ? 'person' : 'people'} included`;
    titleText.append(title, subtitle);
    titleWrap.append(dot, titleText);
    titleCell.append(titleWrap);
    const categoryCell = document.createElement('td');
    const tag = document.createElement('span');
    tag.className = 'category-tag';
    tag.textContent = expense.category;
    categoryCell.append(tag);
    const payerCell = document.createElement('td');
    payerCell.textContent = getMember(group, expense.paidBy)?.name ?? 'Unknown';
    const participantsCell = document.createElement('td');
    participantsCell.textContent = expense.participantIds.map((id) => getMember(group, id)?.name).filter(Boolean).join(', ');
    const dateCell = document.createElement('td');
    dateCell.textContent = new Date(`${expense.date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    const amountCell = document.createElement('td');
    amountCell.className = 'amount-cell';
    amountCell.textContent = formatMoney(expense.amountPaise);
    const actionCell = document.createElement('td');
    const actions = document.createElement('div');
    actions.className = 'row-actions';
    actions.append(actionButton('Edit', 'edit-expense', expense.id), actionButton('Delete', 'delete-expense', expense.id, true));
    actionCell.append(actions);
    row.append(titleCell, categoryCell, payerCell, participantsCell, dateCell, amountCell, actionCell);
    elements.expenseTable.append(row);
  }

  elements.expenseEmpty.classList.toggle('is-hidden', expenses.length > 0);
  if (group.expenses.length > 0 && expenses.length === 0) {
    elements.expenseEmpty.querySelector('strong').textContent = 'No matching expenses';
    elements.expenseEmpty.querySelector('p').textContent = 'Try a different search or category filter.';
  } else {
    elements.expenseEmpty.querySelector('strong').textContent = 'No expenses just yet';
    elements.expenseEmpty.querySelector('p').textContent = 'Add your first shared expense and the math takes care of itself.';
  }
}

function renderCategoryChart(group) {
  const totals = getCategoryTotals(group.expenses);
  const totalPaise = totals.reduce((sum, item) => sum + item.amountPaise, 0);
  const hasExpenses = totalPaise > 0;
  elements.categoryChartEmpty.classList.toggle('is-hidden', hasExpenses);
  elements.categoryChartContent.classList.toggle('is-hidden', !hasExpenses);
  elements.categoryDonutSegments.replaceChildren();
  elements.categoryChartLegend.replaceChildren();
  if (!hasExpenses) return;

  const circumference = 2 * Math.PI * 44;
  let offset = 0;
  for (const item of totals) {
    const segmentLength = circumference * item.amountPaise / totalPaise;
    const visibleLength = Math.max(0, segmentLength - Math.min(1.5, segmentLength / 2));
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('class', 'donut-segment');
    circle.setAttribute('cx', '60');
    circle.setAttribute('cy', '60');
    circle.setAttribute('r', '44');
    circle.setAttribute('stroke', CATEGORY_COLORS[item.category]);
    circle.setAttribute('stroke-dasharray', `${visibleLength} ${circumference - visibleLength}`);
    circle.setAttribute('stroke-dashoffset', String(-offset));
    circle.setAttribute('aria-hidden', 'true');
    elements.categoryDonutSegments.append(circle);

    const percentage = item.amountPaise / totalPaise * 100;
    const row = document.createElement('li');
    row.className = 'category-legend-row';
    const name = document.createElement('span');
    name.className = 'category-legend-name';
    const swatch = document.createElement('span');
    swatch.className = 'category-legend-swatch';
    swatch.style.backgroundColor = CATEGORY_COLORS[item.category];
    swatch.setAttribute('aria-hidden', 'true');
    const categoryName = document.createElement('span');
    categoryName.textContent = item.category;
    name.append(swatch, categoryName);
    const amount = document.createElement('span');
    amount.className = 'category-legend-amount';
    amount.textContent = formatMoney(item.amountPaise);
    const percent = document.createElement('span');
    percent.className = 'category-legend-percent';
    percent.textContent = `${percentage.toFixed(1)}%`;
    row.append(name, amount, percent);
    elements.categoryChartLegend.append(row);
    offset += segmentLength;
  }

  elements.categoryChartTotal.textContent = formatMoney(totalPaise);
  elements.categoryDonut.setAttribute('aria-label', `Total spending ${formatMoney(totalPaise)}, split across ${totals.length} categories.`);
}

function renderBalances(group, balances, settlements) {
  elements.balanceList.replaceChildren();
  const byId = new Map(balances.map((balance) => [balance.memberId, balance]));
  group.members.forEach((member, index) => {
    const balance = byId.get(member.id);
    const row = document.createElement('div');
    row.className = 'balance-row';
    const person = document.createElement('div');
    person.className = 'balance-person';
    person.append(avatarFor(member.name, index));
    const identity = document.createElement('div');
    const name = document.createElement('div');
    name.className = 'balance-name';
    name.textContent = member.name;
    const details = document.createElement('div');
    details.className = 'balance-detail';
    details.textContent = `Paid ${formatMoney(balance.paidPaise)} · share ${formatMoney(balance.sharePaise)}`;
    identity.append(name, details);
    person.append(identity);
    const amount = document.createElement('div');
    amount.className = `balance-amount ${balance.netPaise > 0 ? 'positive' : balance.netPaise < 0 ? 'negative' : 'neutral'}`;
    amount.textContent = formatMoney(balance.netPaise, { signed: true });
    const status = document.createElement('span');
    status.className = 'balance-status';
    status.textContent = balance.netPaise > 0 ? 'to receive' : balance.netPaise < 0 ? 'to pay' : 'settled';
    amount.append(status);
    row.append(person, amount);
    elements.balanceList.append(row);
  });

  if (group.members.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    const message = document.createElement('p');
    message.textContent = 'Add members to see individual balances.';
    empty.append(message);
    elements.balanceList.append(empty);
  }

  const total = sumNetBalances(balances);
  elements.balanceCheck.textContent = formatMoney(total);
  elements.balanceCheck.className = total === 0 ? '' : 'balance-error';
  elements.balanceCheck.title = total === 0 ? 'All member balances add up to zero.' : 'Balances do not currently net to zero.';
  elements.settlementCount.textContent = String(settlements.length);
}

function renderSettlements(group, settlements) {
  elements.settlementList.replaceChildren();
  settlements.forEach((transaction) => {
    const row = document.createElement('div');
    row.className = 'settlement-row';
    const avatars = document.createElement('div');
    avatars.className = 'settlement-avatar';
    avatars.append(avatarFor(getMember(group, transaction.from)?.name ?? '?', 1));
    avatars.append(avatarFor(getMember(group, transaction.to)?.name ?? '?', 0));
    const message = document.createElement('div');
    message.className = 'settlement-message';
    const from = document.createElement('strong');
    from.textContent = getMember(group, transaction.from)?.name ?? 'Unknown';
    const to = document.createElement('strong');
    to.textContent = getMember(group, transaction.to)?.name ?? 'Unknown';
    message.append(from, document.createTextNode(' pays '), to);
    const amount = document.createElement('span');
    amount.className = 'settlement-amount';
    amount.textContent = formatMoney(transaction.amountPaise);
    row.append(avatars, message, amount);
    elements.settlementList.append(row);
  });
  if (!settlements.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    const title = document.createElement('strong');
    title.textContent = group.expenses.length ? 'All settled up' : 'Nothing to settle yet';
    const message = document.createElement('p');
    message.textContent = group.expenses.length ? 'Everyone’s group balance is at zero.' : 'Add a shared expense to get a helpful suggestion here.';
    empty.append(title, message);
    elements.settlementList.append(empty);
  }
}

function render() {
  renderGroups();
  const group = activeGroup();
  if (!group) return;
  const balances = calculateBalances(group);
  const settlements = calculateSettlements(balances);
  renderMembers(group);
  renderParticipantOptions(group);
  renderExpenses(group);
  renderCategoryChart(group);
  renderBalances(group, balances, settlements);
  renderSettlements(group, settlements);
  elements.totalExpenses.textContent = formatMoney(group.expenses.reduce((sum, expense) => sum + expense.amountPaise, 0));
  elements.expenseCount.textContent = String(group.expenses.length);
}

function clearExpenseEdit() {
  elements.expenseForm.reset();
  elements.expenseForm.elements.expenseId.value = '';
  elements.expenseForm.elements.date.value = new Date().toISOString().slice(0, 10);
  $('#save-expense-button').textContent = 'Add expense';
  $('#cancel-edit-button').classList.add('is-hidden');
  const group = activeGroup();
  if (group) renderParticipantOptions(group);
}

elements.groupCreateForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const name = elements.newGroupName.value.trim();
  if (!name) return showToast('Enter a name for your group.', true);
  if (appState.groups.some((group) => group.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
    return showToast('A group with that name already exists.', true);
  }
  const group = createGroup(name);
  appState.groups.push(group);
  appState.activeGroupId = group.id;
  elements.newGroupName.value = '';
  clearExpenseEdit();
  persistAndRender('Your new group is ready.');
});

elements.groupSelect.addEventListener('change', () => {
  appState.activeGroupId = elements.groupSelect.value;
  clearExpenseEdit();
  persistAndRender();
});

$('#rename-group-button').addEventListener('click', async () => {
  const group = activeGroup();
  if (!group) return;
  const name = await openAppDialog({
    title: 'Rename group',
    description: 'Choose a clear name for this group.',
    inputLabel: 'Group name',
    value: group.name,
    maxLength: 60,
    confirmLabel: 'Save name',
    validate: (value) => appState.groups.some((item) => (
      item.id !== group.id && item.name.toLocaleLowerCase() === value.toLocaleLowerCase()
    )) ? 'A group with that name already exists.' : '',
  });
  if (name === null) return;
  group.name = name;
  persistAndRender('Group renamed.');
});

$('#delete-group-button').addEventListener('click', async () => {
  const group = activeGroup();
  if (!group) return;
  const confirmed = await openAppDialog({
    title: 'Delete this group?',
    description: `“${group.name}” and all its members and expenses will be removed. This cannot be undone.`,
    confirmLabel: 'Delete group',
    destructive: true,
  });
  if (!confirmed) return;
  appState.groups = appState.groups.filter((item) => item.id !== group.id);
  if (!appState.groups.length) {
    const replacement = createGroup();
    appState.groups.push(replacement);
    appState.activeGroupId = replacement.id;
  } else {
    appState.activeGroupId = appState.groups[0].id;
  }
  clearExpenseEdit();
  persistAndRender('Group deleted.');
});

elements.memberForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const group = activeGroup();
  if (!group) return;
  const name = elements.memberName.value.trim();
  if (!name) return showToast('Member name cannot be empty.', true);
  if (group.members.some((member) => member.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
    return showToast('That member is already in this group.', true);
  }
  group.members.push({ id: createId(), name });
  elements.memberName.value = '';
  persistAndRender(`${name} added to the group.`);
});

elements.memberList.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const group = activeGroup();
  const member = group?.members.find((item) => item.id === button.dataset.id);
  if (!member) return;
  if (button.dataset.action === 'edit-member') {
    const name = await openAppDialog({
      title: 'Edit member',
      description: 'Update the name shown in this group.',
      inputLabel: 'Member name',
      value: member.name,
      maxLength: 50,
      confirmLabel: 'Save member',
      validate: (value) => group.members.some((item) => (
        item.id !== member.id && item.name.toLocaleLowerCase() === value.toLocaleLowerCase()
      )) ? 'That member is already in this group.' : '',
    });
    if (name === null) return;
    member.name = name;
    persistAndRender('Member updated.');
  } else {
    if (group.expenses.some((expense) => expense.paidBy === member.id || expense.participantIds.includes(member.id))) {
      return showToast('Remove or edit this member’s expenses before deleting them.', true);
    }
    const confirmed = await openAppDialog({
      title: 'Remove this member?',
      description: `${member.name} will be removed from this group.`,
      confirmLabel: 'Remove member',
      destructive: true,
    });
    if (!confirmed) return;
    group.members = group.members.filter((item) => item.id !== member.id);
    persistAndRender('Member removed.');
  }
});

elements.participantList.addEventListener('change', () => {
  elements.participantCount.textContent = `${elements.participantList.querySelectorAll('input:checked').length} selected`;
});

$('#select-all-participants').addEventListener('click', () => {
  elements.participantList.querySelectorAll('input').forEach((input) => { input.checked = true; });
  elements.participantCount.textContent = `${elements.participantList.querySelectorAll('input:checked').length} selected`;
});

$('#clear-participants').addEventListener('click', () => {
  elements.participantList.querySelectorAll('input').forEach((input) => { input.checked = false; });
  elements.participantCount.textContent = '0 selected';
});

elements.expenseForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const group = activeGroup();
  if (!group) return;
  const formData = new FormData(elements.expenseForm);
  const title = String(formData.get('title')).trim();
  const amountPaise = parseAmountToPaise(String(formData.get('amount')));
  const paidBy = String(formData.get('paidBy'));
  const category = String(formData.get('category'));
  const date = String(formData.get('date'));
  const participantIds = [...elements.participantList.querySelectorAll('input:checked')].map((input) => input.value);
  if (!title) return showToast('Enter an expense description.', true);
  if (amountPaise === null) return showToast('Enter a valid amount greater than ₹0.00, with up to two decimals.', true);
  if (!group.members.some((member) => member.id === paidBy)) return showToast('Choose who paid for this expense.', true);
  if (!CATEGORIES.includes(category)) return showToast('Choose a valid expense category.', true);
  if (!date || Number.isNaN(Date.parse(`${date}T00:00:00`))) return showToast('Choose a valid expense date.', true);
  if (!participantIds.length) return showToast('Select at least one person to split this expense.', true);

  const expenseId = String(formData.get('expenseId'));
  const existing = group.expenses.find((expense) => expense.id === expenseId);
  const expense = { id: existing?.id ?? createId(), title, amountPaise, paidBy, category, date, participantIds };
  if (existing) Object.assign(existing, expense);
  else group.expenses.push(expense);
  clearExpenseEdit();
  persistAndRender(existing ? 'Expense updated.' : 'Expense added.');
});

$('#cancel-edit-button').addEventListener('click', clearExpenseEdit);

elements.expenseTable.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const group = activeGroup();
  const expense = group?.expenses.find((item) => item.id === button.dataset.id);
  if (!expense) return;
  if (button.dataset.action === 'edit-expense') {
    const form = elements.expenseForm;
    form.elements.expenseId.value = expense.id;
    form.elements.title.value = expense.title;
    form.elements.amount.value = `${Math.floor(expense.amountPaise / 100)}.${String(expense.amountPaise % 100).padStart(2, '0')}`;
    form.elements.category.value = expense.category;
    form.elements.paidBy.value = expense.paidBy;
    form.elements.date.value = expense.date;
    renderParticipantOptions(group, expense.participantIds);
    form.elements.paidBy.value = expense.paidBy;
    $('#save-expense-button').textContent = 'Save changes';
    $('#cancel-edit-button').classList.remove('is-hidden');
    $('#expense-entry').scrollIntoView({ behavior: 'smooth', block: 'center' });
    form.elements.title.focus({ preventScroll: true });
  } else {
    const confirmed = await openAppDialog({
      title: 'Delete this expense?',
      description: `“${expense.title}” (${formatMoney(expense.amountPaise)}) will be removed from this group.`,
      confirmLabel: 'Delete expense',
      destructive: true,
    });
    if (!confirmed) return;
    group.expenses = group.expenses.filter((item) => item.id !== expense.id);
    persistAndRender('Expense deleted.');
  }
});

$('#expense-search').addEventListener('input', () => {
  const group = activeGroup();
  if (group) renderExpenses(group);
});
$('#category-filter').addEventListener('change', () => {
  const group = activeGroup();
  if (group) renderExpenses(group);
});
$('#expense-sort').addEventListener('change', () => {
  const group = activeGroup();
  if (group) renderExpenses(group);
});

$('#export-button').addEventListener('click', () => {
  const group = activeGroup();
  if (!group?.expenses.length) return showToast('There are no expenses to export.', true);
  const rows = [
    ['Title', 'Amount INR', 'Paid by', 'Category', 'Date', 'Split between'],
    ...group.expenses.map((expense) => [
      expense.title,
      `${Math.floor(expense.amountPaise / 100)}.${String(expense.amountPaise % 100).padStart(2, '0')}`,
      getMember(group, expense.paidBy)?.name ?? '',
      expense.category,
      expense.date,
      expense.participantIds.map((id) => getMember(group, id)?.name).filter(Boolean).join(', '),
    ]),
  ];
  const csv = rows.map((row) => row.map(escapeCsv).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${group.name.replace(/[^a-z0-9-_]+/gi, '-').replace(/^-|-$/g, '') || 'hisaab'}-expenses.csv`;
  link.click();
  URL.revokeObjectURL(url);
  showToast('Expense history exported.');
});

$('#export-backup-button').addEventListener('click', () => {
  const date = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(appState, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `hisaab-backup-${date}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
  showToast('Full Hisaab backup exported.');
});

$('#import-backup-button').addEventListener('click', () => elements.backupFileInput.click());

elements.backupFileInput.addEventListener('change', async () => {
  const file = elements.backupFileInput.files?.[0];
  if (!file) return;
  try {
    let importedState;
    try {
      importedState = parseBackup(await file.text());
    } catch (error) {
      showToast(error.message, true);
      return;
    }

    const confirmed = await openAppDialog({
      title: 'Replace saved data?',
      description: `This backup contains ${importedState.groups.length} group${importedState.groups.length === 1 ? '' : 's'}. Importing it will replace all groups and preferences currently saved in this browser.`,
      confirmLabel: 'Replace and import',
      destructive: true,
    });
    if (!confirmed) return;
    if (!saveState(importedState)) {
      showToast('Could not restore the backup because browser storage is unavailable.', true);
      return;
    }
    appState = importedState;
    applyTheme();
    clearExpenseEdit();
    render();
    showToast('Backup restored successfully.');
  } catch (error) {
    console.error('Hisaab could not read the selected backup file.', error);
    showToast('Could not read this backup file. Choose a valid Hisaab JSON backup.', true);
  } finally {
    elements.backupFileInput.value = '';
  }
});

$('#copy-settlements-button').addEventListener('click', async () => {
  const group = activeGroup();
  if (!group) return;
  const transactions = calculateSettlements(calculateBalances(group));
  const text = transactions.length
    ? transactions.map((item) => `${getMember(group, item.from)?.name} pays ${getMember(group, item.to)?.name} ${formatMoney(item.amountPaise)}`).join('\n')
    : 'Everyone is settled up.';
  try {
    await navigator.clipboard.writeText(text);
    showToast('Settlement suggestions copied.');
  } catch (error) {
    console.error('Could not copy settlement suggestions.', error);
    showToast('Clipboard access is unavailable in this browser.', true);
  }
});

$('#demo-button').addEventListener('click', () => {
  const name = appState.groups.some((group) => group.name.toLocaleLowerCase() === 'goa trip') ? 'Goa Trip demo' : 'Goa Trip';
  const group = createGroup(name);
  const amit = { id: createId(), name: 'Amit' };
  const rahul = { id: createId(), name: 'Rahul' };
  const priya = { id: createId(), name: 'Priya' };
  group.members = [amit, rahul, priya];
  const today = new Date().toISOString().slice(0, 10);
  group.expenses = [
    { id: createId(), title: 'Dinner and snacks', amountPaise: 90000, paidBy: amit.id, category: 'Food', date: today, participantIds: [amit.id, rahul.id, priya.id] },
    { id: createId(), title: 'Cab to the beach', amountPaise: 30000, paidBy: rahul.id, category: 'Travel', date: today, participantIds: [amit.id, rahul.id, priya.id] },
  ];
  appState.groups.push(group);
  appState.activeGroupId = group.id;
  clearExpenseEdit();
  persistAndRender('Demo group added. Your original groups are unchanged.');
});

$('#theme-toggle').addEventListener('click', () => {
  appState.theme = appState.theme === 'dark' ? 'light' : 'dark';
  applyTheme();
  persistAndRender();
});

function applyTheme() {
  document.body.classList.toggle('dark-theme', appState.theme === 'dark');
  const button = $('#theme-toggle');
  button.textContent = appState.theme === 'dark' ? '☀' : '☾';
  button.setAttribute('aria-label', `Switch to ${appState.theme === 'dark' ? 'light' : 'dark'} theme`);
  document.querySelector('meta[name="theme-color"]').content = appState.theme === 'dark' ? '#151c19' : '#f5f8f6';
}

$('#reset-button').addEventListener('click', async () => {
  const confirmed = await openAppDialog({
    title: 'Reset Hisaab data?',
    description: 'All groups, members, expenses, and theme preferences saved in this browser will be permanently removed.',
    confirmLabel: 'Reset all data',
    destructive: true,
  });
  if (!confirmed) return;
  appState = { groups: [createGroup()], activeGroupId: null, theme: 'light' };
  appState.activeGroupId = appState.groups[0].id;
  clearExpenseEdit();
  applyTheme();
  persistAndRender('Hisaab data has been reset.');
});

$('#today-label').textContent = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
elements.expenseForm.elements.date.value = new Date().toISOString().slice(0, 10);
applyTheme();
render();
if (recovered) showToast('Saved data could not be read. Started a fresh group; the error was logged.', true);
