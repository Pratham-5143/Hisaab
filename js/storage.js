const STORAGE_KEY = 'hisaab.state.v1';
const VALID_CATEGORIES = new Set(['Food', 'Travel', 'Shopping', 'Entertainment', 'Rent', 'Other']);

export function createId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `hisaab-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

export function createGroup(name = 'My squad') {
  return { id: createId(), name, members: [], expenses: [] };
}

function isValidState(value) {
  if (!value || typeof value !== 'object' || !Array.isArray(value.groups)) return false;
  if (value.activeGroupId !== null && typeof value.activeGroupId !== 'string') return false;
  if (value.theme !== 'light' && value.theme !== 'dark') return false;

  return value.groups.every((group) => (
    group && typeof group.id === 'string' && typeof group.name === 'string'
    && Array.isArray(group.members) && Array.isArray(group.expenses)
    && group.members.every((member) => member && typeof member.id === 'string' && typeof member.name === 'string')
    && group.expenses.every((expense) => (
      expense && typeof expense.id === 'string' && typeof expense.title === 'string'
      && Number.isSafeInteger(expense.amountPaise) && expense.amountPaise > 0
      && typeof expense.paidBy === 'string' && VALID_CATEGORIES.has(expense.category)
      && typeof expense.date === 'string' && Array.isArray(expense.participantIds)
      && expense.participantIds.every((id) => typeof id === 'string')
    ))
  ));
}

function hasValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isValidBackupState(value) {
  if (!value || typeof value !== 'object' || !Array.isArray(value.groups) || value.groups.length === 0) return false;
  if (typeof value.activeGroupId !== 'string' || (value.theme !== 'light' && value.theme !== 'dark')) return false;

  const ids = new Set();
  const groupNames = new Set();
  const addId = (id) => {
    if (typeof id !== 'string' || !id.trim() || ids.has(id)) return false;
    ids.add(id);
    return true;
  };

  for (const group of value.groups) {
    if (!group || !addId(group.id) || typeof group.name !== 'string' || !group.name.trim()
      || !Array.isArray(group.members) || !Array.isArray(group.expenses)) return false;
    const normalizedGroupName = group.name.trim().toLocaleLowerCase();
    if (groupNames.has(normalizedGroupName)) return false;
    groupNames.add(normalizedGroupName);

    const memberIds = new Set();
    const memberNames = new Set();
    for (const member of group.members) {
      if (!member || !addId(member.id) || typeof member.name !== 'string' || !member.name.trim()) return false;
      const normalizedMemberName = member.name.trim().toLocaleLowerCase();
      if (memberNames.has(normalizedMemberName)) return false;
      memberNames.add(normalizedMemberName);
      memberIds.add(member.id);
    }

    for (const expense of group.expenses) {
      if (!expense || !addId(expense.id) || typeof expense.title !== 'string' || !expense.title.trim()
        || !Number.isSafeInteger(expense.amountPaise) || expense.amountPaise <= 0
        || !memberIds.has(expense.paidBy) || !VALID_CATEGORIES.has(expense.category)
        || typeof expense.date !== 'string' || !hasValidDate(expense.date)
        || !Array.isArray(expense.participantIds) || expense.participantIds.length === 0) return false;
      const participantIds = new Set(expense.participantIds);
      if (participantIds.size !== expense.participantIds.length
        || [...participantIds].some((id) => !memberIds.has(id))) return false;
    }
  }

  return value.groups.some((group) => group.id === value.activeGroupId);
}

export function parseBackup(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new TypeError('This file is not valid JSON.');
  }
  if (!isValidBackupState(parsed)) {
    throw new TypeError('This backup is incomplete or contains invalid groups, members, expenses, or preferences.');
  }
  return {
    groups: parsed.groups.map((group) => ({
      id: group.id,
      name: group.name,
      members: group.members.map((member) => ({ id: member.id, name: member.name })),
      expenses: group.expenses.map((expense) => ({
        id: expense.id,
        title: expense.title,
        amountPaise: expense.amountPaise,
        paidBy: expense.paidBy,
        category: expense.category,
        date: expense.date,
        participantIds: [...expense.participantIds],
      })),
    })),
    activeGroupId: parsed.activeGroupId,
    theme: parsed.theme,
  };
}

export function loadState() {
  const fallback = { groups: [createGroup()], activeGroupId: null, theme: 'light' };
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === null) {
      fallback.activeGroupId = fallback.groups[0].id;
      return { state: fallback, recovered: false };
    }
    const parsed = JSON.parse(stored);
    if (!isValidState(parsed)) throw new TypeError('Stored data does not match the Hisaab data format.');
    const state = {
      groups: parsed.groups,
      activeGroupId: parsed.groups.some((group) => group.id === parsed.activeGroupId)
        ? parsed.activeGroupId
        : (parsed.groups[0]?.id ?? null),
      theme: parsed.theme,
    };
    return { state, recovered: false };
  } catch (error) {
    console.error('Hisaab could not load saved data; starting with an empty group.', error);
    fallback.activeGroupId = fallback.groups[0].id;
    return { state: fallback, recovered: true };
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    console.error('Hisaab could not save data to LocalStorage.', error);
    return false;
  }
}

export function getStorageKey() {
  return STORAGE_KEY;
}
