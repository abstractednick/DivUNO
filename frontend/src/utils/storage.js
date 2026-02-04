const KEY_NAME = 'divuno_name';
const KEY_TABLE = 'divuno_table';

export function getStoredName() {
  try {
    return localStorage.getItem(KEY_NAME) || '';
  } catch {
    return '';
  }
}

export function setStoredName(name) {
  try {
    if (name) localStorage.setItem(KEY_NAME, String(name).trim().slice(0, 32));
    else localStorage.removeItem(KEY_NAME);
  } catch (_) {}
}

export function getStoredTableId() {
  try {
    return localStorage.getItem(KEY_TABLE) || null;
  } catch {
    return null;
  }
}

export function setStoredTableId(tableId) {
  try {
    if (tableId) localStorage.setItem(KEY_TABLE, String(tableId));
    else localStorage.removeItem(KEY_TABLE);
  } catch (_) {}
}

/** Clear stored table so next join uses "find waiting table" (good after server restart). */
export function clearStoredTableId() {
  try {
    localStorage.removeItem(KEY_TABLE);
  } catch (_) {}
}
