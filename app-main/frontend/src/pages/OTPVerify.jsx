import React, { useState, useRef, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { formatApiError } from "../lib/api";
import { Shield, ArrowRight, Loader2, RefreshCw, CheckCircle2, Mail } from "lucide-react";

export default function OTPVerify() {
  const nav = useNavigate();
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [resendMsg, setResendMsg] = useState("");
  const [devOtp, setDevOtp] = useState(""); // shown when SMTP not configured
  const inputRefs = useRef([]);

  // Get email from sessionStorage (set by Register)
  const email = sessionStorage.getItem("otp_email") || "";
  const userName = sessionStorage.getItem("otp_name") || "";

  // Start resend cooldown timer
  useEffect(() => {
    if (resendCooldown > 0) {
      const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [resendCooldown]);

  // Check for dev OTP from sessionStorage
  useEffect(() => {
    const d = sessionStorage.getItem("otp_dev");
    if (d) setDevOtp(d);
  }, []);

  const otp = digits.join("");

  const handleDigit = (idx, val) => {
    const v = val.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[idx] = v;
    setDigits(next);
    setErr("");
    if (v && idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleKeyDown = (idx, e) => {
    if (e.key === "Backspace" && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (pasted.length === 6) {
      setDigits(pasted.split(""));
      inputRefs.current[5]?.focus();
    }
  };

  const submit = useCallback(async (otpOverride) => {
    const otpVal = otpOverride || otp;
    if (otpVal.length < 6) { setErr("Enter all 6 digits"); return; }
    setErr(""); setLoading(true);
    try {
      await api.post("/auth/verify-otp", { email, otp: otpVal });
      setSuccess(true);
      sessionStorage.removeItem("otp_email");
      sessionStorage.removeItem("otp_name");
      sessionStorage.removeItem("otp_dev");
      setTimeout(() => nav("/app/onboarding", { replace: true }), 1500);
    } catch (e) {
      setErr(formatApiError(e));
      setDigits(["", "", "", "", "", ""]);
      inputRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  }, [otp, email, nav]);

  // Auto-submit when all 6 digits filled
  useEffect(() => {
    if (digits.every(Boolean) && digits.join("").length === 6 && !loading && !success) {
      submit(digits.join(""));
    }
  }, [digits, loading, success, submit]);

  const resend = async () => {
    if (resendCooldown > 0 || resending) return;
    setResending(true); setResendMsg(""); setDevOtp("");
    try {
      const { data } = await api.post("/auth/send-otp");
      setResendCooldown(60);
      if (data.otp_dev) {
        setDevOtp(data.otp_dev);
        setResendMsg("OTP sent! (dev mode — check below)");
      } else {
        setResendMsg("OTP sent to your email.");
      }
      setDigits(["", "", "", "", "", ""]);
      inputRefs.current[0]?.focus();
    } catch (e) {
      setResendMsg(formatApiError(e));
    } finally {
      setResending(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA]">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto animate-bounce-once">
            <CheckCircle2 className="w-8 h-8 text-emerald-600" />
          </div>
          <h2 className="font-display text-2xl font-black tracking-tighter text-zinc-900">Verified!</h2>
          <p className="text-sm text-zinc-500">Redirecting you to onboarding…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen grid md:grid-cols-2 bg-[#FAFAFA]">
      {/* Left panel */}
      <div className="hidden md:flex flex-col justify-between p-12 bg-[#0A0A0B] text-white">
        <Link to="/" className="flex items-center gap-2">
          <div className="w-7 h-7 bg-white text-black flex items-center justify-center font-display font-black text-sm">B</div>
          <span className="font-display font-bold text-lg">Bizleap</span>
        </Link>
        <div>
          <div className="overline text-zinc-500 mb-4">SECURE ACCESS</div>
          <h2 className="font-display text-4xl font-black tracking-tighter leading-tight">
            One step away<br />from your<br /><span className="text-[#2563EB]">AI dashboard.</span>
          </h2>
          <p className="mt-6 text-sm text-zinc-400 max-w-sm">
            We've sent a verification code to protect your account. Enter it to continue.
          </p>
        </div>
        <div className="font-mono text-xs text-zinc-600">© {new Date().getFullYear()} Bizleap Tech.</div>
      </div>

      {/* Right panel */}
      <div className="flex items-center justify-center p-8 md:p-16">
        <div className="w-full max-w-md">
          {/* Icon */}
          <div className="w-14 h-14 rounded-2xl bg-[#2563EB]/10 border border-[#2563EB]/20 flex items-center justify-center mb-6">
            <Shield className="w-7 h-7 text-[#2563EB]" />
          </div>

          <h1 className="font-display text-3xl lg:text-4xl font-black tracking-tighter">
            Check your email
          </h1>
          <p className="text-sm text-zinc-600 mt-2 mb-2">
            We sent a 6-digit code to
          </p>
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-900 bg-zinc-100 px-3 py-1.5 rounded-lg mb-8 border border-zinc-200">
            <Mail className="w-4 h-4 text-[#2563EB]" />
            {email || "your email"}
          </div>

          {/* Dev OTP notice */}
          {devOtp && (
            <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-lg">
              <div className="text-xs font-bold text-amber-700 uppercase tracking-wider mb-1">
                🛠 Dev Mode — SMTP not configured
              </div>
              <div className="font-mono text-2xl font-black text-amber-900 tracking-[6px]">{devOtp}</div>
              <p className="text-xs text-amber-600 mt-1">This OTP won't be sent via email until you configure SMTP in <code>.env</code></p>
            </div>
          )}

          {/* 6-digit OTP input */}
          <div className="flex gap-3 mb-6" onPaste={handlePaste} data-testid="otp-inputs">
            {digits.map((d, i) => (
              <input
                key={i}
                ref={(el) => (inputRefs.current[i] = el)}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={d}
                onChange={(e) => handleDigit(i, e.target.value)}
                onKeyDown={(e) => handleKeyDown(i, e)}
                data-testid={`otp-digit-${i}`}
                className={`w-12 h-14 text-center text-2xl font-black border-2 rounded-xl outline-none transition-all bg-white
                  ${d ? "border-[#2563EB] text-[#2563EB] bg-[#2563EB]/5" : "border-zinc-300 text-zinc-900"}
                  focus:border-[#2563EB] focus:ring-4 focus:ring-[#2563EB]/10`}
                autoFocus={i === 0}
              />
            ))}
          </div>

          {err && (
            <div className="mb-4 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2" data-testid="otp-error">
              {err}
            </div>
          )}

          <button
            onClick={() => submit()}
            disabled={loading || otp.length < 6}
            data-testid="otp-submit"
            className="btn-primary w-full py-3 text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-50 rounded-xl mb-6"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
            {loading ? "Verifying…" : "Verify Email"}
          </button>

          {/* Resend */}
          <div className="text-sm text-zinc-600 text-center space-y-2">
            <div>Didn't receive it?</div>
            <button
              onClick={resend}
              disabled={resendCooldown > 0 || resending}
              className="inline-flex items-center gap-1.5 font-medium text-[#2563EB] hover:underline disabled:opacity-50 disabled:no-underline"
            >
              {resending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend code"}
            </button>
            {resendMsg && <div className="text-xs text-zinc-500">{resendMsg}</div>}
          </div>

          <div className="mt-8 text-center">
            <Link to="/login" className="text-sm text-zinc-500 hover:underline">
              ← Back to sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
