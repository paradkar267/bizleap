import React, { useEffect, useState, useCallback } from "react";
import api, { API } from "../lib/api";
import { PageHeader } from "./AppShell";
import { Download, MessageCircle, ChevronRight } from "lucide-react";

const QUALITIES = [
  { key: "", label: "All" },
  { key: "hot", label: "Hot" },
  { key: "warm", label: "Warm" },
  { key: "cold", label: "Cold" },
];

const STATUSES = ["new", "contacted", "qualified", "converted", "lost"];

export default function Leads() {
  const [leads, setLeads] = useState([]);
  const [quality, setQuality] = useState("");
  const [sel, setSel] = useState(null);

  const load = useCallback(async () => {
    const q = quality ? `?quality=${quality}` : "";
    const { data } = await api.get(`/leads${q}`);
    setLeads(data);
  }, [quality]);
  useEffect(() => { load(); }, [load]);

  const updateStatus = async (id, s) => {
    await api.patch(`/leads/${id}`, { status: s });
    setLeads((prev) => prev.map((l) => l.id === id ? { ...l, status: s } : l));
    if (sel?.id === id) setSel({ ...sel, status: s });
  };

  const sendWA = async (id) => {
    await api.post(`/leads/${id}/whatsapp`);
    setLeads((prev) => prev.map((l) => l.id === id ? { ...l, whatsapp_sent: true } : l));
  };

  return (
    <div>
      <PageHeader
        eyebrow="CRM"
        title="Leads"
        subtitle="AI-scored leads from your campaigns. Call hot ones first."
        actions={
          <a href={`${API}/leads/export/csv`} className="inline-flex items-center gap-2 px-4 py-2 text-sm border border-zinc-300 hover:bg-zinc-100" data-testid="export-csv">
            <Download className="w-4 h-4" /> Export CSV
          </a>
        }
      />
      <div className="p-8 grid lg:grid-cols-3 gap-6">
        <div className={`${sel ? "lg:col-span-2" : "lg:col-span-3"}`}>
          <div className="flex gap-2 mb-4 text-xs font-mono">
            {QUALITIES.map((q) => (
              <button key={q.key} onClick={() => setQuality(q.key)} data-testid={`filter-${q.key || "all"}`}
                className={`px-3 py-2 border ${quality === q.key ? "border-[#0A0A0B] bg-[#0A0A0B] text-white" : "border-zinc-300 hover:bg-zinc-100"}`}>
                {q.label.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="border-t border-l border-zinc-200 bg-white">
            <div className="grid grid-cols-12 px-4 py-2 bg-zinc-100 border-r border-b border-zinc-200 text-xs font-mono text-zinc-600">
              <div className="col-span-3">NAME · CITY</div>
              <div className="col-span-2">SCORE</div>
              <div className="col-span-2">QUALITY</div>
              <div className="col-span-3">STATUS</div>
              <div className="col-span-2 text-right">ACTIONS</div>
            </div>
            {leads.length === 0 && <div className="px-4 py-8 text-sm text-zinc-500">No leads yet. Launch a campaign to start receiving them.</div>}
            {leads.map((l) => (
              <button key={l.id} onClick={() => setSel(l)} data-testid={`lead-row-${l.id}`}
                className="w-full grid grid-cols-12 px-4 py-3 border-r border-b border-zinc-200 items-center text-sm text-left hover:bg-zinc-50">
                <div className="col-span-3">
                  <div className="font-medium">{l.full_name}</div>
                  <div className="text-xs text-zinc-500 font-mono">{l.city}</div>
                </div>
                <div className="col-span-2 font-mono text-sm">{l.score}/100</div>
                <div className="col-span-2"><QualityPill q={l.quality} /></div>
                <div className="col-span-3 text-xs font-mono">{l.status?.toUpperCase()}</div>
                <div className="col-span-2 text-right">
                  <ChevronRight className="w-4 h-4 inline text-zinc-400" />
                </div>
              </button>
            ))}
          </div>
        </div>
        {sel && (
          <div className="border border-zinc-200 bg-white p-6" data-testid="lead-detail">
            <div className="flex items-center justify-between">
              <div className="overline text-zinc-500">Lead Detail</div>
              <button onClick={() => setSel(null)} className="text-xs text-zinc-500 hover:underline">Close</button>
            </div>
            <div className="font-display text-2xl font-bold mt-2">{sel.full_name}</div>
            <div className="mt-1"><QualityPill q={sel.quality} /></div>
            <dl className="mt-6 space-y-3 text-sm">
              <Row k="Phone" v={sel.phone} />
              <Row k="Email" v={sel.email} />
              <Row k="City" v={sel.city} />
              <Row k="Source" v={sel.source} />
              <Row k="Score" v={`${sel.score}/100`} />
              <Row k="Received" v={new Date(sel.created_at).toLocaleString()} />
            </dl>
            <div className="mt-6">
              <div className="overline text-zinc-500 mb-2">AI Reasoning</div>
              <ul className="space-y-1 text-sm">
                {sel.score_reasons?.map((r, i) => <li key={i} className="flex gap-2"><span className="text-[#2563EB]">▸</span>{r}</li>)}
              </ul>
            </div>
            <div className="mt-6">
              <div className="overline text-zinc-500 mb-2">Update status</div>
              <div className="flex flex-wrap gap-2">
                {STATUSES.map((s) => (
                  <button key={s} onClick={() => updateStatus(sel.id, s)} data-testid={`status-${s}`}
                    className={`px-3 py-1 text-xs border ${sel.status === s ? "border-[#0A0A0B] bg-[#0A0A0B] text-white" : "border-zinc-300 hover:bg-zinc-100"}`}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-6">
              <button onClick={() => sendWA(sel.id)} disabled={sel.whatsapp_sent} className="w-full px-4 py-3 text-sm bg-[#10B981] text-white hover:bg-[#0A0A0B] disabled:opacity-50 inline-flex items-center justify-center gap-2" data-testid="send-wa">
                <MessageCircle className="w-4 h-4" /> {sel.whatsapp_sent ? "WhatsApp sent" : "Send WhatsApp"}
              </button>
              <div className="text-[10px] text-zinc-400 mt-1 font-mono">MOCKED INTEGRATION (360dialog)</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function QualityPill({ q }) {
  const cls = { hot: "pill-hot", warm: "pill-warm", cold: "pill-cold" }[q] || "pill-cold";
  return <span className={`text-xs font-mono px-2 py-0.5 ${cls}`}>{q?.toUpperCase()}</span>;
}

function Row({ k, v }) {
  return (
    <div className="flex justify-between gap-3 border-b border-zinc-100 pb-2 last:border-b-0">
      <dt className="overline text-zinc-500">{k}</dt>
      <dd className="text-sm text-right break-all">{v}</dd>
    </div>
  );
}
