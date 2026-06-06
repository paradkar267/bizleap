import React, { useEffect, useState } from "react";
import api from "../lib/api";
import { PageHeader } from "./AppShell";
import { ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";

export default function AIHistory() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    const fetchJobs = () => api.get("/ai/jobs").then(({ data }) => {
      setJobs(data || []);
      setLoading(false);
    });
    fetchJobs();
    const int = setInterval(fetchJobs, 10000);
    return () => clearInterval(int);
  }, []);
  
  return (
    <div className="h-full flex flex-col">
      <PageHeader eyebrow="HISTORY" title="AI History" subtitle="View your recent AI generations." />
      
      <div className="flex-1 p-8 overflow-y-auto bg-zinc-50/50">
        <div className="max-w-6xl mx-auto">
          {loading ? (
            <div className="text-center py-12 text-zinc-500">Loading history...</div>
          ) : jobs.length === 0 ? (
            <div className="text-center py-12 text-zinc-500 bg-white border border-zinc-200 rounded-xl">No history yet. Head to AI Studio to create something!</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {jobs.map(j => (
                <div key={j.id} className="bento-card bg-white p-4 rounded-xl border border-zinc-200 shadow-sm flex flex-col hover:border-primary/40 transition-colors">
                  <div className="flex items-center justify-between mb-2 gap-2">
                    <span className="font-semibold text-zinc-900 text-[13px] capitalize truncate">{j.type.replace(/_/g, ' ')}</span>
                    <span className={`text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded shrink-0 ${j.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : j.status === 'failed' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'}`}>
                      {j.status}
                    </span>
                  </div>
                  <div className="text-[12px] text-zinc-600 mb-3 line-clamp-2 min-h-[36px]">
                    {j.input?.product || j.input?.prompt || j.input?.brand_name || 'No input details'}
                  </div>
                  <div className="mt-auto flex items-center justify-between pt-3 border-t border-zinc-100">
                    <div className="text-[10px] text-zinc-400 font-mono">
                      {new Date(j.created_at).toLocaleString([], {hour: '2-digit', minute:'2-digit', month:'short', day:'numeric'})}
                    </div>
                    <Link to={`/app/ai`} state={{ selectedJob: j }} className="text-zinc-400 hover:text-primary transition-colors p-1.5 bg-zinc-50 rounded-md hover:bg-primary/10 shrink-0">
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
