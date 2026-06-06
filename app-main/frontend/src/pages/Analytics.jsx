import React, { useEffect, useState } from "react";
import api from "../lib/api";
import { PageHeader } from "./AppShell";
import { PeriodToggle } from "./Dashboard";
import { ResponsiveContainer, LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, CartesianGrid, XAxis, YAxis, Tooltip, Legend } from "recharts";

const COLORS = ["#2563EB", "#E11D48", "#10B981", "#0A0A0B", "#71717A"];

const TICK_STYLE = { fontSize: 10, fontFamily: "JetBrains Mono", fill: "#71717A" };
const TOOLTIP_STYLE = { fontFamily: "JetBrains Mono", fontSize: 11, borderRadius: 0 };
const LEGEND_STYLE = { fontFamily: "JetBrains Mono", fontSize: 11 };

export default function Analytics() {
  const [d, setD] = useState(null);
  const [period, setPeriod] = useState("30d");
  useEffect(() => { api.get(`/analytics/dashboard?period=${period}`).then(({ data }) => setD(data)); }, [period]);

  const downloadPDF = () => {
    const win = window.open("", "_blank");
    if (!win) return;
    // Build DOM safely (no document.write/innerHTML to avoid XSS)
    const doc = win.document;
    doc.title = "Bizleap Report";
    const style = doc.createElement("style");
    style.textContent = "body{font-family:sans-serif;padding:40px;}h1{font-size:36px}table{width:100%;border-collapse:collapse;margin-bottom:24px}td,th{border:1px solid #ddd;padding:8px;text-align:left}";
    doc.head.appendChild(style);

    const h1 = doc.createElement("h1"); h1.textContent = "Bizleap Performance Report"; doc.body.appendChild(h1);
    const p = doc.createElement("p"); p.textContent = `Period: ${period}`; doc.body.appendChild(p);

    const h2a = doc.createElement("h2"); h2a.textContent = "Totals"; doc.body.appendChild(h2a);
    const t1 = doc.createElement("table");
    Object.entries(d?.totals || {}).forEach(([k, v]) => {
      const tr = doc.createElement("tr");
      const th = doc.createElement("th"); th.textContent = k; tr.appendChild(th);
      const td = doc.createElement("td"); td.textContent = String(v); tr.appendChild(td);
      t1.appendChild(tr);
    });
    doc.body.appendChild(t1);

    const h2b = doc.createElement("h2"); h2b.textContent = "Cities"; doc.body.appendChild(h2b);
    const t2 = doc.createElement("table");
    const hdr = doc.createElement("tr");
    ["City", "Clicks", "Leads"].forEach((lbl) => { const th = doc.createElement("th"); th.textContent = lbl; hdr.appendChild(th); });
    t2.appendChild(hdr);
    (d?.city_breakdown || []).forEach((c) => {
      const tr = doc.createElement("tr");
      [c.city, c.clicks, c.leads].forEach((val) => { const td = doc.createElement("td"); td.textContent = String(val); tr.appendChild(td); });
      t2.appendChild(tr);
    });
    doc.body.appendChild(t2);

    setTimeout(() => win.print(), 300);
  };

  if (!d) return <div className="p-8 font-mono text-xs text-zinc-500">Loading…</div>;

  return (
    <div>
      <PageHeader
        eyebrow="DATA"
        title="Analytics"
        subtitle="Performance metrics, city breakdowns, creative performance."
        actions={
          <div className="flex items-center gap-3">
            <PeriodToggle value={period} onChange={setPeriod} />
            <button onClick={downloadPDF} className="px-4 py-2 text-sm border border-zinc-300 hover:bg-zinc-100" data-testid="dl-pdf">Download PDF</button>
          </div>
        }
      />
      <div className="p-8 space-y-6">
        <div className="grid md:grid-cols-2 gap-6">
          <Card title="Clicks & Leads over time">
            <ResponsiveContainer height={300}>
              <LineChart data={d.daily_trend}>
                <CartesianGrid stroke="#E4E4E7" vertical={false} />
                <XAxis dataKey="date" tick={TICK_STYLE} tickFormatter={(d) => d?.slice(5)} />
                <YAxis tick={TICK_STYLE} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={LEGEND_STYLE} />
                <Line type="monotone" dataKey="clicks" stroke="#2563EB" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="leads" stroke="#E11D48" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </Card>
          <Card title="Spend over time">
            <ResponsiveContainer height={300}>
              <BarChart data={d.daily_trend}>
                <CartesianGrid stroke="#E4E4E7" vertical={false} />
                <XAxis dataKey="date" tick={TICK_STYLE} tickFormatter={(d) => d?.slice(5)} />
                <YAxis tick={TICK_STYLE} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="spend" fill="#0A0A0B" />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>
        <div className="grid md:grid-cols-2 gap-6">
          <Card title="City breakdown">
            <ResponsiveContainer height={300}>
              <PieChart>
                <Pie data={d.city_breakdown} dataKey="leads" nameKey="city" outerRadius={100}>
                  {d.city_breakdown.map((c, i) => <Cell key={c.city} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={LEGEND_STYLE} />
              </PieChart>
            </ResponsiveContainer>
          </Card>
          <Card title="Top cities (table)">
            <table className="w-full text-sm">
              <thead><tr className="text-xs font-mono text-zinc-500 border-b border-zinc-200"><th className="text-left py-2">City</th><th className="text-right">Clicks</th><th className="text-right">Leads</th></tr></thead>
              <tbody>
                {d.city_breakdown.map((c) => (
                  <tr key={c.city} className="border-b border-zinc-100">
                    <td className="py-2">{c.city}</td>
                    <td className="text-right font-mono">{c.clicks}</td>
                    <td className="text-right font-mono">{c.leads}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Card({ title, children }) {
  return (
    <div className="bento-card p-6">
      <div className="overline text-zinc-500 mb-4">{title}</div>
      {children}
    </div>
  );
}
