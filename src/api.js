import { API_BASE_URL } from './config';

const USER_STORAGE_KEY = 'bridgeway-user';

export function loadStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    const user = raw ? JSON.parse(raw) : null;
    return user?.token ? user : null;
  } catch {
    return null;
  }
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getAuthToken() {
  return getStoredUser()?.token || null;
}

/**
 * Authenticated fetch wrapper. Attaches the stored API token when available.
 */
export async function apiFetch(path, options = {}) {
  const token = getAuthToken();
  const headers = {
  ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...options.headers,
  };

  if (token) {
    headers.Authorization = `Token ${token}`;
  }

  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
  return fetch(url, { ...options, headers });
}
