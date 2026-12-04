import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import Button from "../components/ui/Button.jsx";
import { CheckboxField, TextField } from "../components/ui/Field.jsx";
import Icon from "../components/ui/Icon.jsx";
import { useAuth } from "../auth/AuthContext.jsx";
import { normalizeError } from "../lib/errors.js";

export default function LoginPage() {
  const { login, status } = useAuth();
  const nav = useNavigate();
  const from = useLocation().state?.from || "/";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [touched, setTouched] = useState(false);

  if (status === "authed") return <Navigate to={from} replace />;

  async function submit(e) {
    e.preventDefault();
    setTouched(true);
    if (!email.trim() || !password) return;
    setBusy(true); setError(null);
    try { await login(email.trim(), password, remember); nav(from, { replace: true }); }
    catch (err) { setError(normalizeError(err)); setBusy(false); }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-primary-dark p-12 text-white lg:flex" aria-label="About the product">
        <div className="flex items-center gap-3"><span aria-hidden="true" className="grid h-10 w-10 place-items-center rounded-md bg-accent text-lg font-bold">C</span><span className="text-[18px] font-semibold">Construction Reporting</span></div>
        <div>
          <h1 className="max-w-md text-[34px] leading-tight">One place for site reports, reviews and project progress.</h1>
          <p className="mt-4 max-w-md text-[16px] text-slate-300">Record the day on site, let the week add itself up, and give managers a clear queue to review and approve.</p>
        </div>
        <p className="text-[13px] text-slate-400">Daily reports &rarr; weekly workspace &rarr; review &rarr; professional PDFs</p>
      </section>
      <main className="flex items-center justify-center p-6">
        <form onSubmit={submit} noValidate className="w-full max-w-sm space-y-5" aria-labelledby="login-title">
          <div>
            <h2 id="login-title" className="text-[26px] font-bold">Sign in</h2>
            <p className="mt-1 text-[14px] text-muted">Use the account your administrator created for you.</p>
          </div>
          {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[14px] text-danger">{error.status === 401 ? "Incorrect email or password." : error.message}</p>}
          <TextField label="Email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} error={touched && !email.trim() ? "Enter your email" : undefined} />
          <div>
            <div className="relative">
              <TextField label="Password" type={show ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} error={touched && !password ? "Enter your password" : undefined} className="pr-12" />
              <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}
                      className="absolute right-1 top-[26px] grid min-h-[40px] min-w-[40px] place-items-center rounded text-muted hover:text-ink"><Icon name={show ? "eyeOff" : "eye"} size={18} /></button>
            </div>
          </div>
          <CheckboxField label="Keep me signed in on this device" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          <Button type="submit" loading={busy} className="w-full">Sign in</Button>
          <p className="text-[12px] text-muted">Forgot your password? Ask an administrator to reset it for you.</p>
        </form>
      </main>
    </div>
  );
}
