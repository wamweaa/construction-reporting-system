// One shape for every failure the UI can see, so screens never parse axios errors themselves.
export class ApiError extends Error {
  constructor({ status = 0, message = "Something went wrong", errors = {}, network = false } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors || {};
    this.network = network;
  }
  get isConflict() { return this.status === 409; }
  get isAuth() { return this.status === 401; }
  get isForbidden() { return this.status === 403; }
  get isValidation() { return this.status === 422; }
}

const FALLBACK = {
  400: "The request was not valid.",
  401: "Your session has expired. Please sign in again.",
  403: "You do not have permission to do that.",
  404: "That item could not be found.",
  409: "This was changed by someone else or is no longer in a state that allows it.",
  413: "That file is too large.",
  422: "Please check the highlighted fields.",
  429: "Too many requests. Please wait a moment and try again.",
};

export function normalizeError(err) {
  if (err instanceof ApiError) return err;
  const res = err && err.response;
  if (!res) {
    return new ApiError({ network: true, message: "Cannot reach the server. Check your connection and try again." });
  }
  const body = res.data && typeof res.data === "object" ? res.data : {};
  const message = body.message || FALLBACK[res.status] || (res.status >= 500 ? "The server had a problem. Please try again." : "Request failed.");
  return new ApiError({ status: res.status, message, errors: body.errors || {} });
}

const KEY = /^([A-Za-z0-9_]+)(?:\[(\d+)\])?(?:\.([A-Za-z0-9_]+))?$/;

// "manpower[0].headcount" -> {section:"manpower", row:0, field:"headcount"}; "hse.severity" -> {section:"hse", field:"severity"}
export function parseFieldKey(key) {
  const m = KEY.exec(key);
  if (!m) return null;
  return { section: m[1], row: m[2] === undefined ? null : Number(m[2]), field: m[3] || null };
}

// Group the server's flat {key: message} map by section so each section can show its own errors.
export function groupErrors(errors) {
  const bySection = {};
  const unmapped = [];
  for (const [key, message] of Object.entries(errors || {})) {
    const p = parseFieldKey(key);
    if (!p || p.section === "sections") { unmapped.push({ key, message }); continue; }
    const s = (bySection[p.section] ||= { rows: {}, fields: {}, general: [] });
    if (p.row !== null && p.field) ((s.rows[p.row] ||= {})[p.field] = message);
    else if (p.field) s.fields[p.field] = message;
    else s.general.push(message);
  }
  return { bySection, unmapped };
}

export function userMessage(err) {
  return normalizeError(err).message;
}
