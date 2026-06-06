import React, { useEffect, useState } from "react";
import api from "../lib/api";
import { PageHeader } from "./AppShell";
import { useAuth } from "../lib/auth";

export default function Settings() {
  const { user } = useAuth();
  const [brand, setBrand] = useState(null);
  const [prefs, setPrefs] = useState({ email_alerts: true, whatsapp_alerts: true, weekly_reports: true });
  useEffect(() => { api.get("/brand").then(({ data }) => setBrand(data)); }, []);

  return (
    <div>
      <PageHeader eyebrow="ACCOUNT" title="Settings" subtitle="Manage profile, brand, and notifications." />
      <div className="p-8 grid lg:grid-cols-2 gap-6">
        <Section title="Profile">
          <Field k="Name" v={user?.name} />
          <Field k="Email" v={user?.email} />
          <Field k="Phone" v={user?.phone} />
          <Field k="Role" v={user?.role} />
        </Section>
        <Section title="Brand">
          {brand && brand.name ? (
            <>
              <Field k="Brand Name" v={brand.name} />
              <Field k="Industry" v={brand.industry} />
              <Field k="Target Cities" v={(brand.target_cities || []).join(", ")} />
              <Field k="Goal" v={brand.primary_goal} />
              <Field k="Monthly Budget" v={brand.monthly_budget ? `₹${brand.monthly_budget}` : "-"} />
            </>
          ) : <div className="text-sm text-zinc-500">No brand yet.</div>}
        </Section>
        <Section title="Notification Preferences">
          {[
            ["email_alerts", "Email lead alerts"],
            ["whatsapp_alerts", "WhatsApp instant alerts"],
            ["weekly_reports", "Weekly performance email"],
          ].map(([k, l]) => (
            <label key={k} className="flex items-center justify-between border-b border-zinc-100 py-3" data-testid={`pref-${k}`}>
              <span className="text-sm">{l}</span>
              <input type="checkbox" checked={prefs[k]} onChange={(e) => setPrefs({ ...prefs, [k]: e.target.checked })} className="w-4 h-4" />
            </label>
          ))}
        </Section>
        <Section title="Subscription">
          {user?.subscription?.active ? (
            <>
              <Field k="Plan" v={user.subscription.name || user.subscription.plan} />
              <Field k="Renews" v={user.subscription.renews_at ? new Date(user.subscription.renews_at).toLocaleDateString() : "-"} />
              <Field k="Leads limit" v={user.subscription.leads_limit} />
            </>
          ) : <div className="text-sm text-zinc-500">No active subscription. Visit Billing.</div>}
        </Section>
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div className="bento-card p-6">
      <div className="overline text-zinc-500 mb-4">{title}</div>
      <div>{children}</div>
    </div>
  );
}

function Field({ k, v }) {
  return (
    <div className="flex justify-between py-2 border-b border-zinc-100 last:border-b-0">
      <span className="overline text-zinc-500">{k}</span>
      <span className="text-sm font-medium">{v || "-"}</span>
    </div>
  );
}
