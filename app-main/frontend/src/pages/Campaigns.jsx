import React, { useEffect, useState, useCallback } from "react";
import api from "../lib/api";
import { PageHeader } from "./AppShell";
import { Megaphone, Play, Pause, Plus, Sparkles, Loader2, X } from "lucide-react";
import { ResponsiveContainer, LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip } from "recharts";

export default function Campaigns() {
  const [list, setList] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const load = useCallback(async () => {
    const { data } = await api.get("/campaigns");
    setList(data);
  }, []);
  useEffect(() => { load(); }, [load]);

  const action = async (cid, act) => {
    await api.post(`/campaigns/${cid}/action`, { action: act });
    await load();
  };

  return (
    <div>
      <PageHeader
        eyebrow="GROWTH"
        title="Campaigns"
        subtitle="Create, launch and manage Meta ad campaigns."
        actions={
          <button onClick={() => setShowNew(true)} className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm" data-testid="new-campaign-btn">
            <Plus className="w-4 h-4" /> New campaign
          </button>
        }
      />
      <div className="p-8">
        {list.length === 0 ? (
          <Empty onCreate={() => setShowNew(true)} />
        ) : (
          <div className="border-t border-l border-zinc-200">
            <div className="grid grid-cols-12 px-4 py-2 bg-zinc-100 border-r border-b border-zinc-200 text-xs font-mono text-zinc-600">
              <div className="col-span-4">CAMPAIGN</div>
              <div className="col-span-2">STATUS</div>
              <div className="col-span-2">BUDGET/DAY</div>
              <div className="col-span-2">CTR · LEADS</div>
              <div className="col-span-2 text-right">ACTIONS</div>
            </div>
            {list.map((c) => (
              <div key={c.id}>
                <div 
                  className={`grid grid-cols-12 px-4 py-4 border-r border-b border-zinc-200 bg-white items-center text-sm cursor-pointer hover:bg-zinc-50 transition-colors ${expanded === c.id ? 'bg-zinc-50' : ''}`} 
                  onClick={() => setExpanded(expanded === c.id ? null : c.id)}
                  data-testid={`campaign-row-${c.id}`}
                >
                  <div className="col-span-4">
                    <div className="font-medium text-[#2563EB]">{c.name}</div>
                    <div className="text-xs text-zinc-500 font-mono">{c.objective.toUpperCase()} · {c.target_cities?.slice(0, 3).join(", ")}</div>
                  </div>
                  <div className="col-span-2">
                    <StatusPill status={c.status} />
                  </div>
                  <div className="col-span-2 font-mono text-xs">₹{c.daily_budget}</div>
                  <div className="col-span-2 text-xs">
                    {c.stats?.ctr ? <>{c.stats.ctr}% · {c.stats.leads} leads</> : <span className="text-zinc-400">—</span>}
                  </div>
                  <div className="col-span-2 flex justify-end gap-2" onClick={e => e.stopPropagation()}>
                    {c.status === "draft" && <Btn onClick={() => action(c.id, "launch")} icon={<Play className="w-3 h-3" />} label="Launch" testid={`launch-${c.id}`} />}
                    {c.status === "active" && <Btn onClick={() => action(c.id, "pause")} icon={<Pause className="w-3 h-3" />} label="Pause" testid={`pause-${c.id}`} />}
                    {c.status === "paused" && <Btn onClick={() => action(c.id, "resume")} icon={<Play className="w-3 h-3" />} label="Resume" testid={`resume-${c.id}`} />}
                  </div>
                </div>
                {expanded === c.id && (
                  <div className="border-r border-b border-zinc-200 bg-white p-6 shadow-inner">
                    <div className="flex items-center gap-2 mb-4">
                      <Sparkles className="w-4 h-4 text-[#2563EB]" />
                      <div className="font-display font-bold text-lg">Performance Analysis</div>
                    </div>
                    {c.stats?.daily_trend?.length > 0 ? (
                      <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={c.stats.daily_trend}>
                            <CartesianGrid stroke="#E4E4E7" vertical={false} />
                            <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#71717A", fontFamily: "JetBrains Mono" }} tickFormatter={(d) => d?.slice(5)} />
                            <YAxis tick={{ fontSize: 10, fill: "#71717A", fontFamily: "JetBrains Mono" }} />
                            <Tooltip contentStyle={{ fontFamily: "JetBrains Mono", fontSize: 11, borderRadius: 0 }} />
                            <Line type="monotone" dataKey="clicks" stroke="#2563EB" strokeWidth={2} dot={false} />
                            <Line type="monotone" dataKey="leads" stroke="#E11D48" strokeWidth={2} dot={false} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <div className="p-8 text-center border border-dashed border-zinc-300">
                        <div className="text-sm text-zinc-500">Not enough data available for analysis yet.</div>
                        <div className="text-xs text-zinc-400 mt-1">Metrics will appear here once the campaign generates traffic.</div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      {showNew && <NewCampaign onClose={() => setShowNew(false)} onCreated={() => { setShowNew(false); load(); }} />}
    </div>
  );
}

function Btn({ onClick, icon, label, testid }) {
  return (
    <button onClick={onClick} className="px-3 py-1 text-xs border border-zinc-300 hover:bg-[#0A0A0B] hover:text-white hover:border-[#0A0A0B] inline-flex items-center gap-1" data-testid={testid}>
      {icon} {label}
    </button>
  );
}

export function StatusPill({ status }) {
  const cls = { active: "pill-active", paused: "pill-paused", draft: "pill-draft" }[status] || "pill-draft";
  return <span className={`text-xs font-mono px-2 py-0.5 ${cls}`}>{status?.toUpperCase()}</span>;
}

function Empty({ onCreate }) {
  return (
    <div className="border border-dashed border-zinc-300 p-16 text-center bg-white">
      <Megaphone className="w-10 h-10 mx-auto text-zinc-400" />
      <div className="font-display text-2xl font-bold mt-4">No campaigns yet</div>
      <p className="text-sm text-zinc-500 mt-1">Create your first AI-powered Meta campaign.</p>
      <button onClick={onCreate} className="mt-6 btn-primary px-6 py-3 text-sm inline-flex items-center gap-2" data-testid="empty-create-btn">
        <Plus className="w-4 h-4" /> Create campaign
      </button>
    </div>
  );
}

function NewCampaign({ onClose, onCreated }) {
  const [form, setForm] = useState({ name: "", objective: "leads", daily_budget: 500, target_cities: ["Mumbai", "Delhi"], creatives: [] });
  const [genLoading, setGenLoading] = useState(false);
  const [creatives, setCreatives] = useState([]);
  const [copy, setCopy] = useState(null);

  const generate = async () => {
    setGenLoading(true);
    try {
      const { data: cp } = await api.post("/ai/ad-copy", { product: form.name || "your product", audience: form.target_cities.join(", "), tone: "energetic" });
      setCopy(cp);
      // Generate 1 image creative
      const { data: cr } = await api.post("/ai/creative", { prompt: `Professional Meta ad creative for ${form.name || "business"}, ${form.objective}, modern, eye-catching, brand-safe, vibrant` });
      setCreatives([{ image: cr.image_url, headline: cp.variants?.[0]?.headline, body: cp.variants?.[0]?.primary_text }]);
    } catch (e) {
      if (process.env.NODE_ENV === 'development') console.error(e);
    } finally { setGenLoading(false); }
  };

  const save = async () => {
    await api.post("/campaigns", { ...form, creatives });
    onCreated();
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-stretch justify-end" onClick={onClose} data-testid="new-campaign-modal">
      <div className="w-full max-w-2xl bg-white h-full overflow-auto" onClick={(e) => e.stopPropagation()}>
        <div className="px-8 py-6 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <div className="overline text-zinc-500">New campaign</div>
            <div className="font-display text-2xl font-bold mt-1">Create your campaign</div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-zinc-100"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-8 space-y-5">
          <Input label="Campaign name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} testid="nc-name" />
          <div className="grid grid-cols-2 gap-4">
            <label className="block">
              <span className="overline text-zinc-500">Objective</span>
              <select value={form.objective} onChange={(e) => setForm({ ...form, objective: e.target.value })} className="mt-2 w-full px-4 py-3 bg-white border border-zinc-300 text-sm" data-testid="nc-obj">
                <option value="leads">Lead Generation</option>
                <option value="sales">Sales</option>
                <option value="awareness">Awareness</option>
              </select>
            </label>
            <Input label="Daily budget (₹)" type="number" value={form.daily_budget} onChange={(v) => setForm({ ...form, daily_budget: parseFloat(v) || 0 })} testid="nc-budget" />
          </div>
          <div>
            <span className="overline text-zinc-500">Target cities (comma-separated)</span>
            <input
              value={form.target_cities.join(", ")}
              onChange={(e) => setForm({ ...form, target_cities: e.target.value.split(",").map(s => s.trim()).filter(Boolean) })}
              data-testid="nc-cities"
              className="mt-2 w-full px-4 py-3 bg-white border border-zinc-300 text-sm"
            />
          </div>
          <div className="border border-zinc-200 p-4 bg-zinc-50">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2"><Sparkles className="w-4 h-4 text-[#2563EB]" /><span className="overline text-zinc-500">AI Creative Studio</span></div>
              <button onClick={generate} disabled={genLoading} className="text-xs px-3 py-1 border border-zinc-300 hover:bg-[#0A0A0B] hover:text-white inline-flex items-center gap-1" data-testid="nc-generate">
                {genLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />} Generate AI Ad
              </button>
            </div>
            {copy && (
              <div className="mt-4 grid sm:grid-cols-2 gap-4">
                {creatives.map((c, i) => (
                  <div key={i} className="border border-zinc-200 bg-white" data-testid={`nc-creative-${i}`}>
                    <img src={c.image} alt="creative" className="w-full h-48 object-cover" />
                    <div className="p-3">
                      <div className="font-display font-bold">{c.headline}</div>
                      <div className="text-xs text-zinc-600 mt-1">{c.body}</div>
                    </div>
                  </div>
                ))}
                {copy.variants?.slice(1).map((v, i) => (
                  <div key={i} className="border border-zinc-200 bg-white p-3">
                    <div className="font-display font-bold">{v.headline}</div>
                    <div className="text-xs text-zinc-600 mt-1">{v.primary_text}</div>
                    <div className="overline text-zinc-500 mt-2">{v.cta}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="pt-4 flex justify-end gap-3">
            <button onClick={onClose} className="px-4 py-2 text-sm border border-zinc-300 hover:bg-zinc-100">Cancel</button>
            <button onClick={save} disabled={!form.name} className="btn-primary px-6 py-2 text-sm disabled:opacity-50" data-testid="nc-save">Save campaign</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Input({ label, value, onChange, testid, type = "text" }) {
  return (
    <label className="block">
      <span className="overline text-zinc-500">{label}</span>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} data-testid={testid}
        className="mt-2 w-full px-4 py-3 bg-white border border-zinc-300 focus:border-[#2563EB] outline-none text-sm" />
    </label>
  );
}
