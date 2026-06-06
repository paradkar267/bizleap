import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { formatApiError } from "../lib/api";
import { ArrowRight } from "lucide-react";

export function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [email, setEmail] = useState(loc.state?.email || "");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr(""); setLoading(true);
    try {
      const u = await login(email, password);
      const next = loc.state?.from || (u.role === "admin" ? "/admin" : (u.onboarding_completed ? "/app/dashboard" : "/app/onboarding"));
      nav(next, { replace: true });
    } catch (e) {
      setErr(formatApiError(e));
    } finally { setLoading(false); }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your Bizleap workspace">
      <form onSubmit={submit} className="space-y-5" data-testid="login-form">
        <Field label="Email" type="email" value={email} onChange={setEmail} testid="login-email" />
        <Field label="Password" type="password" value={password} onChange={setPassword} testid="login-password" />
        {err && <div className="text-sm text-red-600" data-testid="login-error">{err}</div>}
        <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-60" data-testid="login-submit">
          {loading ? "Signing in..." : "Sign in"} <ArrowRight className="w-4 h-4" />
        </button>
        <div className="text-sm text-zinc-600 flex justify-between">
          <Link to="/forgot-password" className="hover:underline">Forgot password?</Link>
          <Link to="/register" className="hover:underline">Create account</Link>
        </div>
      </form>
    </AuthShell>
  );
}

export function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr(""); setLoading(true);
    try {
      const res = await register(form);
      // Store OTP context for the verify page
      sessionStorage.setItem("otp_email", form.email);
      sessionStorage.setItem("otp_name", form.name);
      if (res?.otp_dev) sessionStorage.setItem("otp_dev", res.otp_dev);
      nav("/verify-otp", { replace: true });
    } catch (e) {
      setErr(formatApiError(e));
    } finally { setLoading(false); }
  };

  return (
    <AuthShell title="Create your account" subtitle="Start your 7-day free trial. No card required.">
      <form onSubmit={submit} className="space-y-4" data-testid="register-form">
        <Field label="Full name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} testid="reg-name" />
        <Field label="Work email" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} testid="reg-email" />
        <Field label="Phone" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} testid="reg-phone" />
        <Field label="Password" type="password" value={form.password} onChange={(v) => setForm({ ...form, password: v })} testid="reg-password" />
        {err && (
          <div className="p-3 bg-red-50 border border-red-100 rounded-md text-sm text-red-600" data-testid="register-error">
            {err.toLowerCase().includes("already registered") ? (
              <span>This email is already registered. <Link to="/login" state={{ email: form.email }} className="underline font-bold">Sign in instead &rarr;</Link></span>
            ) : (
              err
            )}
          </div>
        )}
        <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-60" data-testid="register-submit">
          {loading ? "Creating..." : "Create account"} <ArrowRight className="w-4 h-4" />
        </button>
        <div className="text-sm text-zinc-600 text-center">
          Already have an account? <Link to="/login" className="hover:underline font-medium">Sign in</Link>
        </div>
      </form>
    </AuthShell>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const api = (await import("../lib/api")).default;
      await api.post("/auth/forgot-password", { email });
    } finally {
      setLoading(false);
      setDone(true);
    }
  };
  return (
    <AuthShell title="Reset your password" subtitle="We'll send you a reset link">
      {done ? (
        <div className="space-y-4">
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 text-sm text-emerald-800">
            ✅ If an account exists for <strong>{email}</strong>, a password reset link has been sent. Check your inbox.
          </div>
          <Link to="/login" className="text-sm hover:underline text-zinc-600">← Back to sign in</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" data-testid="forgot-form">
          <Field label="Email" type="email" value={email} onChange={setEmail} testid="forgot-email" />
          <button disabled={loading} className="btn-primary w-full py-3 text-sm font-medium inline-flex items-center justify-center gap-2" data-testid="forgot-submit">
            {loading ? "Sending…" : "Send reset link"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPassword() {
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const [err, setErr] = useState("");
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token") || "";

  const submit = async (e) => {
    e.preventDefault(); setErr("");
    try {
      const api = (await import("../lib/api")).default;
      await api.post("/auth/reset-password", { token, password });
      setDone(true);
    } catch (e) { setErr(formatApiError(e)); }
  };
  return (
    <AuthShell title="Set new password" subtitle="Choose a strong password">
      {done ? (
        <div className="space-y-4">
          <div className="text-sm text-zinc-700">Password updated.</div>
          <Link to="/login" className="btn-primary inline-block px-6 py-3 text-sm">Sign in</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" data-testid="reset-form">
          <Field label="New password" type="password" value={password} onChange={setPassword} testid="reset-password" />
          {err && <div className="text-sm text-red-600">{err}</div>}
          <button className="btn-primary w-full py-3 text-sm font-medium" data-testid="reset-submit">Reset password</button>
        </form>
      )}
    </AuthShell>
  );
}

function Field({ label, value, onChange, type = "text", testid }) {
  return (
    <label className="block">
      <span className="overline text-zinc-500">{label}</span>
      <input
        type={type} value={value} onChange={(e) => onChange(e.target.value)} required
        data-testid={testid}
        className="mt-2 w-full px-4 py-3 bg-white border border-zinc-300 focus:border-[#2563EB] outline-none text-sm"
      />
    </label>
  );
}

function AuthShell({ title, subtitle, children }) {
  return (
    <div className="min-h-screen grid md:grid-cols-2 bg-[#FAFAFA]">
      <div className="hidden md:flex flex-col justify-between p-12 bg-[#0A0A0B] text-white">
        <Link to="/" className="flex items-center gap-2">
          <div className="w-7 h-7 bg-white text-black flex items-center justify-center font-display font-black text-sm">B</div>
          <span className="font-display font-bold text-lg">Bizleap</span>
        </Link>
        <div>
          <div className="overline text-zinc-500 mb-4">AI Marketing OS</div>
          <h2 className="font-display text-4xl font-black tracking-tighter leading-tight">
            Launch Meta ads<br />in 7 minutes.<br /><span className="text-[#2563EB]">Not 7 weeks.</span>
          </h2>
          <p className="mt-6 text-sm text-zinc-400 max-w-sm">Generate creatives, capture leads, score with AI — all from your dashboard.</p>
        </div>
        <div className="font-mono text-xs text-zinc-600">© {new Date().getFullYear()} Bizleap Tech.</div>
      </div>
      <div className="flex items-center justify-center p-8 md:p-16">
        <div className="w-full max-w-md">
          <h1 className="font-display text-3xl lg:text-4xl font-black tracking-tighter">{title}</h1>
          <p className="text-sm text-zinc-600 mt-2 mb-8">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
