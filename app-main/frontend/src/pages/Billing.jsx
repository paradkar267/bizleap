import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import api, { formatApiError } from "../lib/api";
import { PageHeader } from "./AppShell";
import { useAuth } from "../lib/auth";
import { Check, CreditCard, Sparkles, Loader2 } from "lucide-react";

export default function Billing() {
  const { user, fetchMe } = useAuth();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(null); // plan id loading
  const [statusMsg, setStatusMsg] = useState("");
  const loc = useLocation();

  useEffect(() => { api.get("/plans").then(({ data }) => setPlans(data)); }, []);

  // Poll Stripe payment status when returning from Checkout
  useEffect(() => {
    const params = new URLSearchParams(loc.search);
    const sessionId = params.get("session_id");
    const canceled = params.get("canceled");
    if (canceled) { setStatusMsg("Payment canceled."); return; }
    if (!sessionId) return;
    setStatusMsg("Verifying payment…");
    let attempts = 0;
    const max = 6;
    const poll = async () => {
      attempts++;
      try {
        const { data } = await api.get(`/checkout/status/${sessionId}`);
        if (data.payment_status === "paid") {
          setStatusMsg("Payment successful — subscription activated.");
          await fetchMe();
          // Clean URL
          window.history.replaceState({}, "", "/app/billing");
          return;
        }
        if (data.status === "expired") {
          setStatusMsg("Session expired. Please try again.");
          return;
        }
        if (attempts < max) setTimeout(poll, 2500);
        else setStatusMsg("Still processing — refresh in a moment.");
      } catch (e) {
        setStatusMsg("Could not verify payment.");
      }
    };
    poll();
  }, [loc.search, fetchMe]);

  const subscribe = async (planId) => {
    setLoading(planId);
    setStatusMsg("");
    try {
      const { data } = await api.post("/checkout/session", {
        plan: planId,
        origin_url: window.location.origin,
      });
      window.location.href = data.url; // redirect to Stripe Checkout
    } catch (e) {
      setStatusMsg(formatApiError(e));
      setLoading(null);
    }
  };

  return (
    <div>
      <PageHeader eyebrow="BILLING" title="Subscription & Billing" subtitle="Simulated checkout — subscriptions activate instantly in demo mode." />
      <div className="p-8 space-y-8">
        {statusMsg && (
          <div className="border border-zinc-200 bg-white p-4 text-sm" data-testid="bill-status">{statusMsg}</div>
        )}
        {user?.subscription?.active && (
          <div className="border border-zinc-200 bg-[#0A0A0B] text-white p-6" data-testid="active-sub">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div>
                <div className="overline text-zinc-400">Active subscription</div>
                <div className="font-display text-3xl font-black tracking-tighter mt-2">{user.subscription.name || user.subscription.plan?.toUpperCase()}</div>
                <div className="text-xs text-zinc-400 font-mono mt-2">Renews on {new Date(user.subscription.renews_at).toLocaleDateString()}</div>
              </div>
              <div className="text-right">
                <div className="font-display text-4xl font-black">₹{user.subscription.price}<span className="text-base opacity-50">/mo</span></div>
                <div className="text-xs text-zinc-400 font-mono mt-1">Up to {user.subscription.leads_limit} leads/mo</div>
              </div>
            </div>
          </div>
        )}
        <div className="grid md:grid-cols-3 border-t border-l border-zinc-200">
          {plans.map((p) => {
            const active = user?.subscription?.plan === p.id;
            const isLoading = loading === p.id;
            return (
              <div key={p.id} className={`border-r border-b border-zinc-200 p-8 ${active ? "bg-[#FAFAFA]" : "bg-white"}`} data-testid={`bill-plan-${p.id}`}>
                <div className="flex items-center justify-between">
                  <div className="font-display font-bold text-2xl tracking-tight">{p.name}</div>
                  {active && <span className="font-mono text-xs bg-[#10B981] text-white px-2 py-0.5">CURRENT</span>}
                </div>
                <div className="mt-6 font-display font-black text-4xl tracking-tighter">₹{p.price}<span className="text-base font-normal opacity-60">/mo</span></div>
                <div className="text-sm mt-2 text-zinc-500">Up to {p.leads_limit} leads/month</div>
                <ul className="mt-6 space-y-2 text-sm">
                  {p.features.map((f) => <li key={f} className="flex items-start gap-2"><Check className="w-4 h-4 mt-0.5 text-[#10B981]" />{f}</li>)}
                </ul>
                <button
                  onClick={() => subscribe(p.id)}
                  disabled={active || isLoading}
                  data-testid={`subscribe-${p.id}`}
                  className="mt-8 w-full inline-flex items-center justify-center px-6 py-3 text-sm font-medium btn-primary disabled:opacity-50"
                >
                  {isLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CreditCard className="w-4 h-4 mr-2" />}
                  {active ? "Current plan" : (isLoading ? "Redirecting…" : "Subscribe")}
                </button>
              </div>
            );
          })}
        </div>
        <div className="border border-zinc-200 bg-white p-6 flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-[#2563EB] mt-1" />
          <div>
            <div className="font-display font-bold text-lg tracking-tight">Save 15% on annual billing</div>
            <p className="text-sm text-zinc-600 mt-1">Switch to annual billing and lock in best pricing for 12 months.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
