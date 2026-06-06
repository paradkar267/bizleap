import React, { useEffect, useState, useCallback } from "react";
import api from "../lib/api";
import { PageHeader } from "./AppShell";
import { StatusPill } from "./Campaigns";
import { ShieldCheck, Check } from "lucide-react";

export default function Admin() {
  const [tab, setTab] = useState("users");
  return (
    <div>
      <PageHeader eyebrow="ADMIN" title="Internal Admin" subtitle="Manage users and approve campaigns." />
      <div className="px-8 pt-6 flex gap-2 text-sm font-mono">
        {[["users", "Users"], ["campaigns", "Campaigns"]].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} data-testid={`admin-tab-${k}`}
            className={`px-4 py-2 border ${tab === k ? "bg-[#0A0A0B] text-white border-[#0A0A0B]" : "border-zinc-300 hover:bg-zinc-100"}`}>{l}</button>
        ))}
      </div>
      <div className="p-8">
        {tab === "users" ? <Users /> : <Campaigns />}
      </div>
    </div>
  );
}

function Users() {
  const [users, setUsers] = useState([]);
  useEffect(() => { api.get("/admin/users").then(({ data }) => setUsers(data)); }, []);
  return (
    <div className="border-t border-l border-zinc-200 bg-white">
      <div className="grid grid-cols-12 px-4 py-2 bg-zinc-100 border-r border-b border-zinc-200 text-xs font-mono text-zinc-600">
        <div className="col-span-3">EMAIL</div>
        <div className="col-span-2">NAME</div>
        <div className="col-span-2">ROLE</div>
        <div className="col-span-2">PLAN</div>
        <div className="col-span-3">CREATED</div>
      </div>
      {users.map((u) => (
        <div key={u.id} className="grid grid-cols-12 px-4 py-3 border-r border-b border-zinc-200 items-center text-sm" data-testid={`admin-user-${u.id}`}>
          <div className="col-span-3 font-mono text-xs">{u.email}</div>
          <div className="col-span-2">{u.name}</div>
          <div className="col-span-2">
            <span className={`text-xs font-mono px-2 py-0.5 ${u.role === "admin" ? "pill-active" : "pill-draft"}`}>{u.role?.toUpperCase()}</span>
          </div>
          <div className="col-span-2 text-xs">{u.subscription?.plan || "-"}</div>
          <div className="col-span-3 text-xs font-mono text-zinc-500">{u.created_at?.slice(0, 19)}</div>
        </div>
      ))}
    </div>
  );
}

function Campaigns() {
  const [items, setItems] = useState([]);
  const load = useCallback(async () => { const { data } = await api.get("/admin/campaigns"); setItems(data); }, []);
  useEffect(() => { load(); }, [load]);
  const approve = async (cid) => { await api.post(`/admin/campaigns/${cid}/approve`); load(); };
  return (
    <div className="border-t border-l border-zinc-200 bg-white">
      <div className="grid grid-cols-12 px-4 py-2 bg-zinc-100 border-r border-b border-zinc-200 text-xs font-mono text-zinc-600">
        <div className="col-span-4">NAME</div>
        <div className="col-span-2">STATUS</div>
        <div className="col-span-2">BUDGET</div>
        <div className="col-span-2">APPROVED</div>
        <div className="col-span-2 text-right">ACTION</div>
      </div>
      {items.map((c) => (
        <div key={c.id} className="grid grid-cols-12 px-4 py-3 border-r border-b border-zinc-200 items-center text-sm" data-testid={`admin-camp-${c.id}`}>
          <div className="col-span-4">{c.name}</div>
          <div className="col-span-2"><StatusPill status={c.status} /></div>
          <div className="col-span-2 font-mono text-xs">₹{c.daily_budget}</div>
          <div className="col-span-2">
            {c.approved ? <span className="text-xs font-mono text-[#10B981] inline-flex items-center gap-1"><Check className="w-3 h-3" /> APPROVED</span> : <span className="text-xs font-mono text-zinc-500">PENDING</span>}
          </div>
          <div className="col-span-2 text-right">
            {!c.approved && <button onClick={() => approve(c.id)} className="px-3 py-1 text-xs border border-zinc-300 hover:bg-[#0A0A0B] hover:text-white inline-flex items-center gap-1" data-testid={`approve-${c.id}`}><ShieldCheck className="w-3 h-3" /> Approve</button>}
          </div>
        </div>
      ))}
    </div>
  );
}
