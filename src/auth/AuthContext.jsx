import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { auth } from "../api/endpoints.js";
import { onAuthExpired, tokenStore } from "../api/client.js";

const Ctx = createContext(null);
export const AuthContext = Ctx; // exported so tests can supply a user without the network

export function AuthProvider({ children }) {
  const qc = useQueryClient();
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(tokenStore.access ? "loading" : "anon"); // loading | authed | anon

  const expire = useCallback(() => { tokenStore.clear(); qc.clear(); setUser(null); setStatus("anon"); }, [qc]);
  useEffect(() => { onAuthExpired(expire); }, [expire]);

  useEffect(() => {
    if (status !== "loading") return undefined;
    let live = true;
    auth.me().then((u) => { if (live) { setUser(u); setStatus("authed"); } }).catch(() => { if (live) expire(); });
    return () => { live = false; };
  }, [status, expire]);

  const login = useCallback(async (email, password, remember) => {
    const res = await auth.login(email, password);
    tokenStore.set(res, remember);
    setUser(res.user);
    setStatus("authed");
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try { await auth.logout(); } catch { /* the token is dropped locally either way */ }
    expire();
  }, [expire]);

  const value = useMemo(() => ({ user, status, login, logout }), [user, status, login, logout]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside <AuthProvider>");
  return v;
}
