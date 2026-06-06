import React, { useEffect, useState } from "react";
import api from "../lib/api";
import { PageHeader } from "./AppShell";
import { ResponsiveContainer, LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, BarChart, Bar } from "recharts";
import { TrendingUp, Users, IndianRupee, Megaphone, Sparkles, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";

const fmtIN = (n) => new Intl.NumberFormat("en-IN").format(n || 0);
const fmtINR = (n) => `₹${fmtIN(Math.round(n || 0))}`;

// Stable Recharts style constants (prevent inline-object re-renders)
const TICK_STYLE = { fill: "#71717A", fontSize: 10, fontFamily: "JetBrains Mono" };
const TOOLTIP_STYLE = { fontFamily: "JetBrains Mono", fontSize: 11, border: "1px solid #E4E4E7", borderRadius: 0 };

export default function Dashboard() {
  const [d, setD] = useState(null);
  const [period, setPeriod] = useState("30d");

  useEffect(() => {
    api.get(`/analytics/dashboard?period=${period}`).then(({ data }) => setD(data));
  }, [period]);

  if (!d) return <div className="p-8 font-mono text-xs text-zinc-500">Loading…</div>;

  return (
    <div>
      <PageHeader
        eyebrow="OVERVIEW"
        title="Dashboard"
        subtitle="Your marketing performance at a glance."
        actions={<PeriodToggle value={period} onChange={setPeriod} />}
      />
      <div className="p-8 space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 border-t border-l border-zinc-200">
          <KPI label="Impressions" value={fmtIN(d.totals.impressions)} icon={<TrendingUp className="w-4 h-4" />} />
          <KPI label="Clicks · CTR" value={`${fmtIN(d.totals.clicks)} · ${d.totals.ctr}%`} icon={<TrendingUp className="w-4 h-4" />} />
          <KPI label="Leads · CPL" value={`${fmtIN(d.totals.leads)} · ${fmtINR(d.totals.cpl)}`} icon={<Users className="w-4 h-4" />} accent />
          <KPI label="Spend · ROAS" value={`${fmtINR(d.totals.spend)} · ${d.totals.roas}x`} icon={<IndianRupee className="w-4 h-4" />} />
        </div>

        {/* Charts */}
        <div className="grid md:grid-cols-3 gap-6">
          <div className="bento-card p-6 md:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="overline text-zinc-500">Trend</div>
                <div className="font-display font-bold text-xl">Performance over time</div>
              </div>
            </div>
            <div className="h-72">
              <ResponsiveContainer>
                <AreaChart data={d.daily_trend}>
                  <defs>
                    <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2563EB" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#2563EB" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#E4E4E7" vertical={false} />
                  <XAxis dataKey="date" tick={TICK_STYLE} tickFormatter={(d) => d?.slice(5)} />
                  <YAxis tick={TICK_STYLE} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Area type="monotone" dataKey="impressions" stroke="#2563EB" fill="url(#g1)" strokeWidth={2} />
                  <Area type="monotone" dataKey="leads" stroke="#E11D48" fill="none" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bento-card p-6">
            <div className="overline text-zinc-500">Top cities</div>
            <div className="font-display font-bold text-xl">Leads by city</div>
            <div className="h-60 mt-3">
              <ResponsiveContainer>
                <BarChart data={d.city_breakdown}>
                  <CartesianGrid stroke="#E4E4E7" vertical={false} />
                  <XAxis dataKey="city" tick={TICK_STYLE} />
                  <YAxis tick={TICK_STYLE} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="leads" fill="#0A0A0B" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Recommendations + quick links */}
        <div className="grid md:grid-cols-3 gap-6">
          <div className="bento-card p-6 md:col-span-2">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-4 h-4 text-[#2563EB]" />
              <div className="overline text-zinc-500">AI Recommendations</div>
            </div>
            <ul className="space-y-3 text-sm">
              {d.recommendations.map((r) => (
                <li key={r} className="flex items-start gap-3 border-t border-zinc-100 pt-3 first:border-t-0 first:pt-0">
                  <span className="font-mono text-xs text-[#2563EB] mt-0.5">→</span>
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="bento-card p-6">
            <div className="overline text-zinc-500">Campaigns</div>
            <div className="mt-4 flex items-baseline gap-2">
              <div className="font-display text-5xl font-black tracking-tighter">{d.active_campaigns}</div>
              <div className="text-sm text-zinc-500">/ {d.campaigns_count} total</div>
            </div>
            <div className="mt-4 text-xs text-zinc-500">Active campaigns</div>
            <Link to="/app/campaigns" className="mt-6 inline-flex items-center gap-1 text-sm hover:underline" data-testid="dash-go-campaigns">
              <Megaphone className="w-4 h-4" /> Manage campaigns <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function KPI({ label, value, icon, accent }) {
  return (
    <div className={`p-6 border-r border-b border-zinc-200 ${accent ? "bg-[#0A0A0B] text-white" : "bg-white"}`}>
      <div className="flex items-center justify-between">
        <div className={`overline ${accent ? "text-zinc-400" : "text-zinc-500"}`}>{label}</div>
        <span className={accent ? "text-[#E11D48]" : "text-zinc-400"}>{icon}</span>
      </div>
      <div className="mt-3 font-display text-3xl font-black tracking-tighter">{value}</div>
    </div>
  );
}

export function PeriodToggle({ value, onChange }) {
  return (
    <div className="flex border border-zinc-200 bg-white text-xs font-mono">
      {["7d", "30d", "90d"].map((p) => (
        <button
          key={p} onClick={() => onChange(p)}
          data-testid={`period-${p}`}
          className={`px-3 py-2 ${value === p ? "bg-[#0A0A0B] text-white" : "text-zinc-600 hover:bg-zinc-100"}`}
        >
          {p.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
