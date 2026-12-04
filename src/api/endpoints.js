import { del, fetchBlob, get, getWithMeta, patch, post, put } from "./client.js";

export const auth = {
  login: (email, password) => post("/api/auth/login", { email, password }),
  me: () => get("/api/auth/me"),
  logout: () => post("/api/auth/logout"),
};

export const dashboard = { summary: () => get("/api/dashboard/summary") };

export const projects = {
  list: () => get("/api/projects"),
  get: (pid) => get(`/api/projects/${pid}`),
  create: (body) => post("/api/projects", body),
  progress: (pid) => get(`/api/projects/${pid}/progress`),
  progressItems: (pid) => get(`/api/projects/${pid}/progress-items`),
  weeks: (pid) => get(`/api/projects/${pid}/weeks`),
  createWeek: (pid, date) => post(`/api/projects/${pid}/weeks`, { date }),
};

export const reports = {
  get: (rid) => get(`/api/reports/${rid}`),
  coverage: (rid) => get(`/api/reports/${rid}/coverage`),
  weeklySummary: (rid) => get(`/api/reports/${rid}/weekly-summary`),
  regenerateWeekly: (rid) => post(`/api/reports/${rid}/regenerate-weekly`),
  createDaily: (weeklyId, date) => post(`/api/reports/${weeklyId}/dailies`, { date }),
  editor: (rid) => get(`/api/reports/${rid}/editor`),
  saveEditor: (rid, payload) => patch(`/api/reports/${rid}/editor/save`, payload),
  weeklyEditor: (rid) => get(`/api/reports/${rid}/weekly-editor`),
  saveWeeklyEditor: (rid, payload) => patch(`/api/reports/${rid}/weekly-editor/save`, payload),
  copySource: (rid) => get(`/api/reports/${rid}/copy-source`),
  workflow: (rid) => get(`/api/reports/${rid}/workflow`),
  transition: (rid, action, body = {}) => post(`/api/reports/${rid}/${action}`, body),
};

export const nextWeekPlan = {
  add: (rid, body) => post(`/api/reports/${rid}/next-week-plan`, body),
  remove: (rid, id) => del(`/api/reports/${rid}/next-week-plan/${id}`),
};

export const attachments = {
  list: (rid) => get(`/api/reports/${rid}/attachments`),
  upload: (rid, file, caption, onProgress) => {
    const form = new FormData();
    form.append("file", file);
    if (caption) form.append("caption", caption);
    return post(`/api/reports/${rid}/attachments`, form, {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (e) => onProgress && e.total && onProgress(Math.round((e.loaded / e.total) * 100)),
      timeout: 120000,
    });
  },
  remove: (aid) => del(`/api/attachments/${aid}`),
  blob: (url) => fetchBlob(url),
};

export const notifications = {
  list: () => getWithMeta("/api/notifications"),
  read: (id) => post(`/api/notifications/${id}/read`),
  readAll: () => post("/api/notifications/read-all"),
};

export const search = { query: (q) => get("/api/search", { q }) };

// PDFs need the auth header, so they are fetched as blobs rather than opened by URL.
export const pdf = {
  report: (rid) => fetchBlob(`/api/reports/${rid}/pdf`),
  preview: (rid) => fetchBlob(`/api/reports/${rid}/pdf/preview`),
  presentation: (rid) => fetchBlob(`/api/reports/${rid}/presentation-pdf`),
  versions: (rid) => get(`/api/reports/${rid}/pdf/versions`),
  version: (rid, v) => fetchBlob(`/api/reports/${rid}/pdf/versions/${v}`),
};

const base = (pid) => `/api/projects/${pid}`;

export const registers = {
  list: (pid, path, params) => getWithMeta(`${base(pid)}/${path}`, params),
  summary: (pid, path) => get(`${base(pid)}/${path}/summary`),
  create: (pid, path, body) => post(`${base(pid)}/${path}`, body),
  update: (pid, path, id, body) => patch(`${base(pid)}/${path}/${id}`, body),
  remove: (pid, path, id) => del(`${base(pid)}/${path}/${id}`),
};

export const documents = {
  list: (pid, params) => get(`${base(pid)}/documents`, params),
  upload: (pid, form, onProgress) => post(`${base(pid)}/documents`, form, {
    headers: { "Content-Type": "multipart/form-data" }, timeout: 180000,
    onUploadProgress: (e) => onProgress && e.total && onProgress(Math.round((e.loaded / e.total) * 100)),
  }),
  update: (pid, id, body) => patch(`${base(pid)}/documents/${id}`, body),
  remove: (pid, id) => del(`${base(pid)}/documents/${id}`),
  blob: (pid, id) => fetchBlob(`${base(pid)}/documents/${id}/file`),
};

export const history = { list: (pid, params) => getWithMeta(`${base(pid)}/history`, params) };

export const progress = {
  history: (pid, weeks = 12) => get(`${base(pid)}/progress/history`, { weeks }),
  sources: (pid, iid) => get(`${base(pid)}/progress-items/${iid}/sources`),
  createItem: (pid, body) => post(`${base(pid)}/progress-items`, body),
  updateItem: (pid, iid, body) => patch(`${base(pid)}/progress-items/${iid}`, body),
  removeItem: (pid, iid) => del(`${base(pid)}/progress-items/${iid}`),
  recalculate: (pid) => post(`${base(pid)}/progress/recalculate`),
};

export const pprs = {
  list: (pid) => get(`${base(pid)}/progress-reports`),
  get: (pid, id) => get(`${base(pid)}/progress-reports/${id}`),
  create: (pid, body) => post(`${base(pid)}/progress-reports`, body),
  saveText: (pid, id, body) => put(`${base(pid)}/progress-reports/${id}`, body),
  generate: (pid, id) => post(`${base(pid)}/progress-reports/${id}/generate`),
  submit: (pid, id) => post(`${base(pid)}/progress-reports/${id}/submit`),
  return: (pid, id, reason) => post(`${base(pid)}/progress-reports/${id}/return`, { reason }),
  approve: (pid, id) => post(`${base(pid)}/progress-reports/${id}/approve`),
  remove: (pid, id) => del(`${base(pid)}/progress-reports/${id}`),
  pdf: (pid, id) => fetchBlob(`${base(pid)}/progress-reports/${id}/pdf`),
};

export const users = {
  list: (q) => get("/api/users", q ? { q } : undefined),
  directory: () => get("/api/users/directory"),
  roles: () => get("/api/roles"),
  create: (body) => post("/api/users", body),
  update: (id, body) => patch(`/api/users/${id}`, body),
  resetPassword: (id, password) => post(`/api/users/${id}/password`, { password }),
  changePassword: (body) => post("/api/auth/change-password", body),
};

export const members = {
  list: (pid) => get(`${base(pid)}/members`),
  add: (pid, body) => post(`${base(pid)}/members`, body),
  remove: (pid, uid) => del(`${base(pid)}/members/${uid}`),
};

export const templates = {
  list: (params) => get("/api/section-templates", params),
  get: (id) => get(`/api/section-templates/${id}`),
  create: (body) => post("/api/section-templates", body),
  update: (id, body) => put(`/api/section-templates/${id}`, body),
  publish: (id) => post(`/api/section-templates/${id}/publish`),
  archive: (id) => post(`/api/section-templates/${id}/archive`),
  versions: (id) => get(`/api/section-templates/${id}/versions`),
};

export const projectAdmin = {
  sections: (pid) => get(`${base(pid)}/admin/sections`),
  saveSections: (pid, body) => put(`${base(pid)}/admin/sections`, body),
  permissions: (pid) => get(`${base(pid)}/section-permissions`),
  savePermissions: (pid, permissions) => put(`${base(pid)}/section-permissions`, { permissions }),
  profile: (pid) => get(`${base(pid)}/reporting-profile`),
  saveProfile: (pid, body) => put(`${base(pid)}/reporting-profile`, body),
  patchProject: (pid, body) => patch(base(pid), body),
  branding: (pid, color) => patch(`${base(pid)}/branding`, { theme_color: color }),
  uploadLogo: (pid, file) => { const f = new FormData(); f.append("file", file); return post(`${base(pid)}/branding/logo`, f, { headers: { "Content-Type": "multipart/form-data" } }); },
  deleteLogo: (pid) => del(`${base(pid)}/branding/logo`),
  logoUrl: (pid) => `${base(pid)}/branding/logo`,
};

export const prefs = { get: () => get("/api/notifications/preferences"), save: (preferences) => put("/api/notifications/preferences", { preferences }) };
export const system = { health: () => get("/api/dashboard/health") };
