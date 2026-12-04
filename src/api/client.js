import axios from "axios";
import { normalizeError } from "../lib/errors.js";

const BASE = import.meta.env?.VITE_API_BASE_URL || "";

// Tokens live in localStorage when "remember me" is ticked, otherwise sessionStorage (cleared with the tab).
const ACCESS = "crs.access", REFRESH = "crs.refresh", REMEMBER = "crs.remember";
const stores = () => [globalThis.sessionStorage, globalThis.localStorage];

export const tokenStore = {
  get access() { return read(ACCESS); },
  get refresh() { return read(REFRESH); },
  set(tokens, remember) {
    this.clear();
    const target = remember ? globalThis.localStorage : globalThis.sessionStorage;
    try {
      target.setItem(ACCESS, tokens.access_token);
      target.setItem(REFRESH, tokens.refresh_token);
      if (remember) target.setItem(REMEMBER, "1");
    } catch { /* storage unavailable: session lasts until reload */ }
  },
  setAccess(token) {
    for (const s of stores()) { try { if (s.getItem(ACCESS)) s.setItem(ACCESS, token); } catch { /* ignore */ } }
  },
  clear() {
    for (const s of stores()) { try { s.removeItem(ACCESS); s.removeItem(REFRESH); s.removeItem(REMEMBER); } catch { /* ignore */ } }
  },
};

function read(key) {
  for (const s of stores()) { try { const v = s.getItem(key); if (v) return v; } catch { /* ignore */ } }
  return null;
}

let expiredHandler = () => {};
export const onAuthExpired = (fn) => { expiredHandler = fn; };

export const api = axios.create({ baseURL: BASE, timeout: 30000 });

api.interceptors.request.use((config) => {
  const t = config.__useRefresh ? tokenStore.refresh : tokenStore.access;
  if (t) config.headers.Authorization = `Bearer ${t}`;
  return config;
});

let refreshing = null; // one refresh at a time; concurrent 401s all wait for it

async function refreshAccess() {
  if (!tokenStore.refresh) throw new Error("no refresh token");
  const res = await axios.post(`${BASE}/api/auth/refresh`, null, { headers: { Authorization: `Bearer ${tokenStore.refresh}` } });
  const token = res.data?.data?.access_token;
  if (!token) throw new Error("bad refresh response");
  tokenStore.setAccess(token);
  return token;
}

api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const cfg = error.config || {};
    const isAuthCall = /\/api\/auth\/(login|refresh)/.test(cfg.url || "");
    if (error.response?.status === 401 && !cfg.__retried && !isAuthCall && tokenStore.refresh) {
      try {
        refreshing = refreshing || refreshAccess().finally(() => { refreshing = null; });
        const token = await refreshing;
        cfg.__retried = true;
        cfg.headers = { ...cfg.headers, Authorization: `Bearer ${token}` };
        return api(cfg);
      } catch {
        tokenStore.clear();
        expiredHandler();
        return Promise.reject(normalizeError(error));
      }
    }
    if (error.response?.status === 401 && !isAuthCall) { tokenStore.clear(); expiredHandler(); }
    return Promise.reject(normalizeError(error));
  },
);

const data = (p) => p.then((r) => r.data.data);
export const get = (url, params) => data(api.get(url, { params }));
export const post = (url, body, config) => data(api.post(url, body, config));
export const patch = (url, body) => data(api.patch(url, body));
export const put = (url, body) => data(api.put(url, body));
export const del = (url) => data(api.delete(url));
export const getWithMeta = (url, params) => api.get(url, { params }).then((r) => r.data); // keeps top-level `total`, `unread`

export async function fetchBlob(url) {
  const res = await api.get(url, { responseType: "blob" });
  return res.data;
}
