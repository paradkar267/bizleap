import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../lib/api";
import { useAuth } from "../lib/auth";
import { ArrowRight, Check, Sparkles, Loader2 } from "lucide-react";

const STEPS = ["Brand Info", "Audience & Goals", "Competitors", "Assets"];

export default function Onboarding() {
  const { user, fetchMe } = useAuth();
  const nav = useNavigate();
  const [step, setStep] = useState(1);
  const [jobId, setJobId] = useState(null);
  const [jobStatus, setJobStatus] = useState(null);

  const [s1, setS1] = useState({ name: "", industry: "", description: "", website: "" });
  const [s2, setS2] = useState({ target_cities: [], age_range: "25-45", gender: "all", interests: [], primary_goal: "leads", monthly_budget: 20000 });
  const [s3, setS3] = useState({ reference_companies: [], ad_style_preference: "bold" });
  const [s4, setS4] = useState({ logo_url: "", product_images: [] });

  useEffect(() => {
    if (user && user.onboarding_completed) nav("/app/dashboard", { replace: true });
  }, [user, nav]);

  useEffect(() => {
    if (!jobId) return;
    const id = setInterval(async () => {
      try {
        const { data } = await api.get(`/ai/job/${jobId}`);
        setJobStatus(data);
        if (data.status === "completed" || data.status === "failed") clearInterval(id);
      } catch (err) {
        if (process.env.NODE_ENV === 'development') console.error("AI job poll failed:", err);
      }
    }, 1500);
    return () => clearInterval(id);
  }, [jobId]);

  const next = async () => {
    if (step === 1) { await api.post("/brand/step1", s1); setStep(2); return; }
    if (step === 2) { await api.post("/brand/step2", s2); setStep(3); return; }
    if (step === 3) {
      // If job not yet started, kick it off and stay on step 3 to show progress
      if (!jobId) {
        const { data } = await api.post("/brand/step3", s3);
        setJobId(data.job_id);
        return;
      }
      // Allow advancing once job is done (completed or failed) or via skip
      setStep(4);
      return;
    }
    if (step === 4) {
      await api.post("/brand/step4", s4);
      await fetchMe();
      nav("/app/dashboard");
    }
  };

  const jobDone = jobStatus?.status === "completed" || jobStatus?.status === "failed";
  const ctaLabel = step === 3
    ? (!jobId ? "Run AI Analysis" : (jobDone ? "Continue" : "Analyzing…"))
    : step === 4 ? "Finish" : "Continue";
  const ctaDisabled = step === 3 && jobId && !jobDone;

  return (
    <div className="min-h-screen bg-[#FAFAFA] grid lg:grid-cols-12">
      <div className="lg:col-span-4 bg-[#0A0A0B] text-white p-12 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2 mb-12">
            <div className="w-7 h-7 bg-white text-black flex items-center justify-center font-display font-black text-sm">B</div>
            <span className="font-display font-bold text-lg">Bizleap</span>
          </div>
          <div className="overline text-zinc-500">Step {step} of 4</div>
          <h2 className="font-display text-4xl font-black tracking-tighter mt-3 leading-tight">{STEPS[step - 1]}</h2>
          <p className="text-zinc-400 text-sm mt-3 max-w-xs">A few quick questions and your AI marketing assistant is ready.</p>
        </div>
        <ol className="space-y-3">
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-center gap-3 text-sm" data-testid={`onboard-step-${i+1}`}>
              <div className={`w-6 h-6 flex items-center justify-center text-xs font-mono ${i + 1 < step ? "bg-[#10B981] text-black" : i + 1 === step ? "bg-white text-black" : "bg-zinc-800 text-zinc-500"}`}>
                {i + 1 < step ? <Check className="w-3 h-3" /> : i + 1}
              </div>
              <span className={i + 1 === step ? "text-white" : "text-zinc-500"}>{s}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="lg:col-span-8 p-8 lg:p-16">
        <div className="max-w-2xl">
          {step === 1 && <Step1 data={s1} set={setS1} />}
          {step === 2 && <Step2 data={s2} set={setS2} />}
          {step === 3 && <Step3 data={s3} set={setS3} jobStatus={jobStatus} jobId={jobId} />}
          {step === 4 && <Step4 data={s4} set={setS4} />}
          <div className="mt-10 flex items-center justify-between">
            <button
              onClick={() => setStep(Math.max(1, step - 1))}
              disabled={step === 1}
              className="text-sm hover:underline disabled:opacity-30"
              data-testid="onboard-back"
            >
              ← Back
            </button>
            <button
              onClick={next}
              disabled={ctaDisabled}
              data-testid="onboard-next"
              className="btn-primary px-8 py-3 text-sm font-medium inline-flex items-center gap-2 disabled:opacity-60"
            >
              {ctaLabel} <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          {step === 3 && jobId && !jobDone && (
            <div className="mt-3 text-xs text-zinc-500 text-right">
              <button onClick={() => setStep(4)} className="hover:underline" data-testid="onboard-skip-ai">
                Skip and continue →
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = "text", testid, placeholder }) {
  return (
    <label className="block">
      <span className="overline text-zinc-500">{label}</span>
      <input
        type={type} value={value} placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        data-testid={testid}
        className="mt-2 w-full px-4 py-3 bg-white border border-zinc-300 focus:border-[#2563EB] outline-none text-sm"
      />
    </label>
  );
}

function TagInput({ label, value, onChange, testid, placeholder }) {
  const [text, setText] = useState("");
  const add = (v) => { const t = v.trim(); if (!t) return; onChange([...new Set([...value, t])]); setText(""); };
  return (
    <div>
      <div className="overline text-zinc-500 mb-2">{label}</div>
      <div className="flex flex-wrap gap-2 mb-2">
        {value.map((t) => (
          <span key={t} className="bg-zinc-100 border border-zinc-200 text-xs px-2 py-1 flex items-center gap-2">
            {t}
            <button onClick={() => onChange(value.filter((x) => x !== t))} className="text-zinc-400 hover:text-red-500">×</button>
          </span>
        ))}
      </div>
      <input
        value={text} onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(text); } }}
        onBlur={() => add(text)}
        placeholder={placeholder}
        data-testid={testid}
        className="w-full px-4 py-3 bg-white border border-zinc-300 focus:border-[#2563EB] outline-none text-sm"
      />
    </div>
  );
}

function Step1({ data, set }) {
  return (
    <div className="space-y-5">
      <h3 className="font-display text-2xl font-bold tracking-tight">Tell us about your brand</h3>
      <Field label="Brand name" value={data.name} onChange={(v) => set({ ...data, name: v })} testid="b-name" placeholder="Acme Interiors" />
      <Field label="Industry" value={data.industry} onChange={(v) => set({ ...data, industry: v })} testid="b-industry" placeholder="Interior Design" />
      <Field label="Description" value={data.description} onChange={(v) => set({ ...data, description: v })} testid="b-desc" placeholder="What do you sell?" />
      <Field label="Website (optional)" value={data.website} onChange={(v) => set({ ...data, website: v })} testid="b-web" placeholder="https://" />
    </div>
  );
}

function Step2({ data, set }) {
  return (
    <div className="space-y-5">
      <h3 className="font-display text-2xl font-bold tracking-tight">Audience & goals</h3>
      <TagInput label="Target cities" value={data.target_cities} onChange={(v) => set({ ...data, target_cities: v })} testid="b-cities" placeholder="Press Enter to add (e.g. Mumbai)" />
      <div className="grid grid-cols-2 gap-4">
        <Field label="Age range" value={data.age_range} onChange={(v) => set({ ...data, age_range: v })} testid="b-age" />
        <label className="block">
          <span className="overline text-zinc-500">Gender</span>
          <select value={data.gender} onChange={(e) => set({ ...data, gender: e.target.value })} className="mt-2 w-full px-4 py-3 bg-white border border-zinc-300 text-sm" data-testid="b-gender">
            <option value="all">All</option><option value="male">Male</option><option value="female">Female</option>
          </select>
        </label>
      </div>
      <TagInput label="Interests" value={data.interests} onChange={(v) => set({ ...data, interests: v })} testid="b-interests" placeholder="Press Enter to add (e.g. Home Decor)" />
      <div className="grid grid-cols-2 gap-4">
        <label className="block">
          <span className="overline text-zinc-500">Primary Goal</span>
          <select value={data.primary_goal} onChange={(e) => set({ ...data, primary_goal: e.target.value })} className="mt-2 w-full px-4 py-3 bg-white border border-zinc-300 text-sm" data-testid="b-goal">
            <option value="leads">Generate Leads</option><option value="sales">Drive Sales</option><option value="awareness">Brand Awareness</option>
          </select>
        </label>
        <Field label="Monthly budget (₹)" type="number" value={data.monthly_budget} onChange={(v) => set({ ...data, monthly_budget: parseFloat(v) || 0 })} testid="b-budget" />
      </div>
    </div>
  );
}

function Step3({ data, set, jobStatus, jobId }) {
  return (
    <div className="space-y-5">
      <h3 className="font-display text-2xl font-bold tracking-tight">Competitors & style</h3>
      <TagInput label="Reference companies (3-5)" value={data.reference_companies} onChange={(v) => set({ ...data, reference_companies: v })} testid="b-refs" placeholder="Add competitor name (Press Enter)" />
      <label className="block">
        <span className="overline text-zinc-500">Ad style preference</span>
        <div className="mt-2 grid grid-cols-4 gap-2">
          {["bold", "minimal", "story", "premium"].map((s) => (
            <button key={s} type="button" onClick={() => set({ ...data, ad_style_preference: s })} data-testid={`b-style-${s}`}
              className={`p-3 border text-sm capitalize ${data.ad_style_preference === s ? "border-[#0A0A0B] bg-[#0A0A0B] text-white" : "border-zinc-300 hover:border-zinc-500"}`}>
              {s}
            </button>
          ))}
        </div>
      </label>
      {jobId && jobStatus && (
        <div className="mt-6 border border-zinc-200 p-5 bg-white" data-testid="ai-job-card">
          <div className="flex items-center gap-2"><Sparkles className="w-4 h-4 text-[#2563EB]" /><span className="overline text-zinc-500">AI Competitor Analysis</span></div>
          <div className="mt-3 flex items-center gap-2 text-sm">
            {jobStatus.status !== "completed" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4 text-[#10B981]" />}
            <span className="font-mono text-xs">{jobStatus.status?.toUpperCase()} · {jobStatus.progress}%</span>
          </div>
          <div className="mt-3 h-1 bg-zinc-100">
            <div className="h-1 bg-[#2563EB] transition-all" style={{ width: `${jobStatus.progress}%` }}></div>
          </div>
          {jobStatus.result && (
            <div className="mt-4 text-xs space-y-2">
              {jobStatus.result.insights?.slice(0, 3).map((i, idx) => (
                <div key={idx} className="flex gap-2"><span className="text-[#2563EB]">▸</span><span>{i}</span></div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Step4({ data, set }) {
  const [uploading, setUploading] = useState(false);
  const onUpload = async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { data: res } = await api.post("/uploads", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      set({ ...data, logo_url: res.url });
    } catch (err) {
      if (process.env.NODE_ENV === 'development') console.error("Upload failed", err);
    } finally { setUploading(false); }
  };
  return (
    <div className="space-y-5">
      <h3 className="font-display text-2xl font-bold tracking-tight">Brand assets</h3>
      <div>
        <span className="overline text-zinc-500">Logo</span>
        <div className="mt-2 border border-dashed border-zinc-300 p-6 text-center">
          {data.logo_url ? (
            <img src={data.logo_url} alt="logo" className="h-24 mx-auto object-contain" />
          ) : (
            <div className="text-sm text-zinc-500">Upload your logo (PNG/SVG/JPEG, ≤5MB)</div>
          )}
          <input type="file" accept="image/*" onChange={onUpload} className="mt-3 text-xs" data-testid="b-logo-upload" disabled={uploading} />
          {uploading && <div className="text-xs text-zinc-500 mt-2">Uploading…</div>}
        </div>
      </div>
      <div>
        <span className="overline text-zinc-500">Product image URLs (one per line)</span>
        <textarea
          rows="4"
          value={data.product_images.join("\n")}
          onChange={(e) => set({ ...data, product_images: e.target.value.split("\n").map(s => s.trim()).filter(Boolean) })}
          data-testid="b-products"
          placeholder="https://..."
          className="mt-2 w-full px-4 py-3 bg-white border border-zinc-300 focus:border-[#2563EB] outline-none text-sm"
        />
      </div>
    </div>
  );
}
