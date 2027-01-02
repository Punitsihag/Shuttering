const TOKEN_KEY = 'shuttering_jwt_token';
const USER_KEY = 'shuttering_auth_user';
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function apiUrl(path) {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${normalized}`;
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveAuthSession(authResponse) {
  localStorage.setItem(TOKEN_KEY, authResponse.token);
  localStorage.setItem(USER_KEY, JSON.stringify(authResponse.user));
}

export function clearAuthSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export async function apiRequest(path, options = {}) {
  const token = getStoredToken();
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const method = String(options.method || 'GET').toUpperCase();
  const res = await fetch(apiUrl(path), {
    ...options,
    ...(method === 'GET' ? { cache: 'no-store' } : {}),
    headers,
  });

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }

  if (!res.ok) {
    if (res.status === 401 && !path.includes('/api/auth/')) {
      clearAuthSession();
    }
    const fallbackMsg = res.status === 401
      ? 'Session expired or invalid. Please log out and log in again.'
      : res.status === 403
      ? 'Access denied (403). Your session may have expired — please log out and log in again with your company account.'
      : `Request failed (${res.status})`;
    const err = new Error(data?.message || fallbackMsg);
    err.status = res.status;
    throw err;
  }

  return data;
}
