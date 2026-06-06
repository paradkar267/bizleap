import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import api from "../lib/api";
import { PageHeader } from "./AppShell";
import { 
  Sparkles, Loader2, ArrowRight, Image as ImgIcon, 
  MessageSquare, Mail, LayoutTemplate, Mic, Check, Copy, Download,
  Play, BarChart2, Pause, Square, RefreshCw, TrendingUp, Users, DollarSign, Eye,
  Target, Zap, AlertTriangle, Lightbulb, ChevronRight, X
} from "lucide-react";

export default function AIStudio() {
  const location = useLocation();
  const [tab, setTab] = useState("copy");
  const [selectedJob, setSelectedJob] = useState(null);

  useEffect(() => {
    if (location.state?.selectedJob) {
      const job = location.state.selectedJob;
      setSelectedJob(job);
      const typeMap = {
        brand_voice: 'voice',
        creative_generation: 'creative',
        image_variations: 'creative',
        social_post: 'social',
        landing_page: 'landing',
        email_sequence: 'email',
        competitor_analysis: 'competitor',
        ad_copy: 'copy'
      };
      if (typeMap[job.type]) setTab(typeMap[job.type]);
    }
  }, [location.state]);
  
  const TABS = [
    { id: "copy", label: "Ad Copy", icon: Sparkles },
    { id: "creative", label: "Creatives", icon: ImgIcon },
    { id: "social", label: "Social Posts", icon: MessageSquare },
    { id: "email", label: "Email Sequence", icon: Mail },
    { id: "landing", label: "Landing Page", icon: LayoutTemplate },
    { id: "voice", label: "Brand Voice", icon: Mic },
    { id: "competitor", label: "Competitor", icon: TrendingUp },
    { id: "adrun", label: "Ad Run", icon: Play },
    { id: "manager", label: "Ad Manager", icon: BarChart2 },
  ];

  return (
    <div className="h-full flex flex-col">
      <PageHeader eyebrow="AI STUDIO" title="Creative Hub" subtitle="Generate premium content using Claude 3 & DALL-E 3." />
      
      <div className="px-8 pt-6 flex gap-2 text-sm font-mono overflow-x-auto border-b border-zinc-200 pb-px shrink-0">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} data-testid={`ai-tab-${t.id}`}
            className={`px-4 py-2 border-b-2 flex items-center gap-2 transition-colors whitespace-nowrap
              ${tab === t.id ? "border-primary text-primary" : "border-transparent text-zinc-500 hover:text-zinc-900"}`}>
            <t.icon className="w-4 h-4" />
            {t.label}
          </button>
        ))}
      </div>
      
      <div className="flex-1 p-8 items-start min-h-0 overflow-y-auto bg-zinc-50/50">
        <div className="max-w-6xl mx-auto">
          {tab === "copy" && <CopyGen selectedJob={selectedJob} />}
          {tab === "creative" && <CreativeGen selectedJob={selectedJob} />}
          {tab === "social" && <SocialGen selectedJob={selectedJob} />}
          {tab === "email" && <EmailGen selectedJob={selectedJob} />}
          {tab === "landing" && <LandingGen selectedJob={selectedJob} />}
          {tab === "voice" && <VoiceGen selectedJob={selectedJob} />}
          {tab === "competitor" && <CompetitorGen selectedJob={selectedJob} />}
          {tab === "adrun" && <AdRunGen />}
          {tab === "manager" && <AdManagerDash />}
        </div>
      </div>
    </div>
  );
}

// ----- HELPERS -----
function Field({ label, value, onChange, placeholder, type="text" }) {
  return (
    <label className="block">
      <span className="overline text-zinc-500 mb-1.5 block">{label}</span>
      {type === "textarea" ? (
         <textarea value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} rows={3}
            className="w-full px-3 py-2 bg-white border border-zinc-300 rounded text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all" />
      ) : (
         <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
            className="w-full px-3 py-2 bg-white border border-zinc-300 rounded text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all" />
      )}
    </label>
  );
}

function SelectField({ label, value, onChange, options }) {
  return (
    <label className="block">
      <span className="overline text-zinc-500 mb-1.5 block">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 bg-white border border-zinc-300 rounded text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  return (
    <button onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
      className={`p-1.5 rounded-md hover:bg-zinc-200 transition-colors ${copied ? 'animate-copy text-emerald-600 bg-emerald-50' : 'text-zinc-400 hover:text-zinc-700 bg-zinc-100'}`}
      title="Copy to clipboard">
      {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
    </button>
  );
}

function LoadingShimmer() {
  return (
    <div className="space-y-4 w-full">
      <div className="h-4 bg-zinc-200 rounded animate-shimmer w-1/3"></div>
      <div className="h-24 bg-zinc-200 rounded animate-shimmer"></div>
      <div className="flex gap-2 items-center text-sm text-zinc-500 font-medium">
        Generating with AI 
        <div className="flex gap-1 ml-1">
          <div className="h-1.5 w-1.5 bg-primary rounded-full typing-dot"></div>
          <div className="h-1.5 w-1.5 bg-primary rounded-full typing-dot" style={{animationDelay: '0.2s'}}></div>
          <div className="h-1.5 w-1.5 bg-primary rounded-full typing-dot" style={{animationDelay: '0.4s'}}></div>
        </div>
      </div>
    </div>
  );
}

// ----- TABS -----

function CopyGen({ selectedJob }) {
  const [form, setForm] = useState({ product: "", audience: "", tone: "energetic" });
  const [out, setOut] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (selectedJob && selectedJob.type === 'ad_copy') {
      setForm(selectedJob.input || { product: "", audience: "", tone: "energetic" });
      setOut(selectedJob.result || selectedJob.output);
    }
  }, [selectedJob]);
  
  const submit = async () => {
    setLoading(true); setOut(null);
    try { const { data } = await api.post("/ai/ad-copy", form); setOut(data); }
    finally { setLoading(false); }
  };
  
  return (
    <div className="grid lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 bento-card p-6 space-y-5 sticky top-0 h-fit shadow-sm bg-white border-zinc-200">
        <h3 className="font-display font-semibold text-lg flex items-center gap-2"><Sparkles className="w-4 h-4 text-primary"/> Generator Inputs</h3>
        <Field label="Product / Brand" value={form.product} onChange={(v) => setForm({ ...form, product: v })} placeholder="e.g. Bizleap Pro CRM" />
        <Field label="Target audience" value={form.audience} onChange={(v) => setForm({ ...form, audience: v })} placeholder="e.g. SMB Owners in India" />
        <SelectField label="Tone" value={form.tone} onChange={(v) => setForm({ ...form, tone: v })} 
          options={[{value:"energetic", label:"Energetic"}, {value:"premium", label:"Premium"}, {value:"professional", label:"Professional"}, {value:"urgency", label:"Urgency"}]} />
        
        <button onClick={submit} disabled={loading || !form.product} className="btn-primary w-full py-2.5 rounded-md text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-50 mt-4">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} Generate Copy
        </button>
      </div>
      
      <div className="lg:col-span-7 space-y-4">
        {loading && <div className="bento-card p-8 bg-white shadow-sm border-zinc-200"><LoadingShimmer /></div>}
        {out?.variants?.map((v, i) => (
          <div key={i} className="bento-card p-6 bg-white hover:border-primary/50 transition-colors group relative shadow-sm border-zinc-200 glass-card">
            <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
              <CopyButton text={`${v.headline}\n\n${v.primary_text}\n\n${v.description}\n\n${v.hashtags?.map(h=>`#${h}`).join(' ')}`} />
            </div>
            <div className="flex items-center gap-2 mb-3">
              <span className="overline text-primary bg-primary/10 px-2 py-0.5 rounded">Variant {i + 1}</span>
              <span className="text-xs text-zinc-400 font-mono">{v.primary_text?.length || 0} chars</span>
            </div>
            <div className="font-display text-xl font-bold tracking-tight text-zinc-900 mb-2">{v.headline}</div>
            <p className="text-sm text-zinc-700 leading-relaxed mb-4">{v.primary_text}</p>
            {v.description && <p className="text-xs font-medium text-zinc-500 italic mb-4">"{v.description}"</p>}
            
            <div className="flex items-center justify-between mt-4 pt-4 border-t border-zinc-100">
              <div className="flex gap-2 flex-wrap">
                {v.hashtags?.map(h => <span key={h} className="text-xs text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded-sm font-mono">#{h}</span>)}
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary uppercase tracking-wide bg-primary/5 px-2 py-1 rounded">
                {v.cta} <ArrowRight className="w-3 h-3" />
              </div>
            </div>
          </div>
        ))}
        {!out && !loading && (
          <div className="bento-card p-16 text-center border-dashed border-2 bg-white/50 border-zinc-200">
            <Sparkles className="w-10 h-10 mx-auto text-zinc-300 mb-3" />
            <h3 className="font-display font-medium text-zinc-900">No variants generated yet</h3>
            <p className="text-sm text-zinc-500 mt-1">Fill out the form to generate AI ad copy variants.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function CreativeGen({ selectedJob }) {
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState("modern");
  const [out, setOut] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (selectedJob && (selectedJob.type === 'creative_generation' || selectedJob.type === 'image_variations')) {
      setPrompt(selectedJob.input?.prompt || "");
      setStyle(selectedJob.input?.style || "modern");
      setOut(selectedJob.result || selectedJob.output);
    }
  }, [selectedJob]);
  
  const STYLES = ["modern", "minimal", "bold", "festive", "premium", "tech"];
  
  const submit = async () => {
    setLoading(true); setOut(null);
    try { const { data } = await api.post("/ai/image-variations", { prompt, style }); setOut(data); }
    finally { setLoading(false); }
  };
  
  return (
    <div className="grid lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 bento-card p-6 space-y-5 sticky top-0 h-fit shadow-sm bg-white border-zinc-200">
        <h3 className="font-display font-semibold text-lg flex items-center gap-2"><ImgIcon className="w-4 h-4 text-primary"/> Image Studio</h3>
        <Field type="textarea" label="Visual Prompt" value={prompt} onChange={setPrompt} placeholder="Describe the creative..." />
        
        <div>
          <span className="overline text-zinc-500 mb-2 block">Style Preset</span>
          <div className="grid grid-cols-3 gap-2">
            {STYLES.map(s => (
              <button key={s} onClick={() => setStyle(s)} 
                className={`text-xs py-2 rounded-md font-medium border capitalize transition-colors
                  ${style === s ? 'bg-primary text-white border-primary gradient-border-active shadow-sm shadow-primary/20' : 'bg-white border-zinc-200 text-zinc-600 hover:border-primary/30'}`}>
                {s}
              </button>
            ))}
          </div>
        </div>
        
        <button onClick={submit} disabled={loading || !prompt} className="btn-primary w-full py-2.5 rounded-md text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-50 mt-4">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImgIcon className="w-4 h-4" />} Generate Images
        </button>
      </div>
      
      <div className="lg:col-span-7">
        {loading && <div className="bento-card p-8 bg-white shadow-sm border-zinc-200"><LoadingShimmer /></div>}
        {out?.images && (
          <div className="grid sm:grid-cols-2 gap-6">
            {out.images.map((img, i) => (
              <div key={i} className="bento-card overflow-hidden group bg-white shadow-sm hover:shadow-md hover:border-primary/50 transition-all border-zinc-200 glass-card">
                <div className="relative aspect-square bg-zinc-100 flex items-center justify-center">
                  <img src={img.url} alt={`Variation ${i+1}`} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3 backdrop-blur-[2px]">
                    <a href={img.url} target="_blank" rel="noreferrer" className="bg-white text-zinc-900 p-2 rounded-full hover:scale-105 transition-transform shadow-lg">
                      <Download className="w-4 h-4" />
                    </a>
                  </div>
                  {img.fallback && <div className="absolute top-2 right-2 bg-red-500 text-white text-[10px] px-2 py-0.5 rounded uppercase font-bold shadow-sm">Fallback</div>}
                </div>
                <div className="p-4 flex items-center justify-between border-t border-zinc-100 bg-zinc-50/50">
                  <span className="text-sm font-medium text-zinc-900 capitalize">{img.style} Style</span>
                  <span className="text-xs text-zinc-500 font-mono bg-white px-1.5 py-0.5 rounded border border-zinc-200">Var {img.variation}</span>
                </div>
              </div>
            ))}
          </div>
        )}
        {!out && !loading && (
          <div className="bento-card p-16 text-center border-dashed border-2 bg-white/50 border-zinc-200">
            <ImgIcon className="w-10 h-10 mx-auto text-zinc-300 mb-3" />
            <h3 className="font-display font-medium text-zinc-900">DALL-E 3 Image Generation</h3>
            <p className="text-sm text-zinc-500 mt-1">Select a style and prompt to generate high-quality creatives.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function SocialGen({ selectedJob }) {
  const [form, setForm] = useState({ product: "", topic: "", tone: "engaging", platform: "instagram" });
  const [out, setOut] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (selectedJob && selectedJob.type === 'social_post') {
      setForm(selectedJob.input || { product: "", topic: "", tone: "engaging", platform: "instagram" });
      setOut(selectedJob.result || selectedJob.output);
    }
  }, [selectedJob]);
  
  const submit = async () => {
    setLoading(true); setOut(null);
    try { const { data } = await api.post("/ai/social-post", form); setOut(data); }
    finally { setLoading(false); }
  };
  
  return (
    <div className="grid lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 bento-card p-6 space-y-5 sticky top-0 h-fit shadow-sm bg-white border-zinc-200">
        <h3 className="font-display font-semibold text-lg flex items-center gap-2"><MessageSquare className="w-4 h-4 text-primary"/> Social Posts</h3>
        <Field label="Product / Service" value={form.product} onChange={(v) => setForm({ ...form, product: v })} placeholder="e.g. New Summer Collection" />
        <Field label="Topic / Angle" value={form.topic} onChange={(v) => setForm({ ...form, topic: v })} placeholder="e.g. 50% Off Flash Sale" />
        
        <SelectField label="Platform" value={form.platform} onChange={(v) => setForm({ ...form, platform: v })} 
          options={[{value:"instagram", label:"Instagram"}, {value:"linkedin", label:"LinkedIn"}, {value:"twitter", label:"Twitter/X"}]} />
          
        <SelectField label="Tone" value={form.tone} onChange={(v) => setForm({ ...form, tone: v })} 
          options={[{value:"engaging", label:"Engaging"}, {value:"professional", label:"Professional"}, {value:"humorous", label:"Humorous"}]} />
        
        <button onClick={submit} disabled={loading || !form.product} className="btn-primary w-full py-2.5 rounded-md text-sm font-medium inline-flex items-center justify-center gap-2 mt-4 disabled:opacity-50">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageSquare className="w-4 h-4" />} Generate Post
        </button>
      </div>
      
      <div className="lg:col-span-7">
        {loading && <div className="bento-card p-8 bg-white shadow-sm border-zinc-200"><LoadingShimmer /></div>}
        {out?.posts && (
          <div className="space-y-6">
            {out.engagement_tip && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex gap-3 text-sm text-amber-900 shadow-sm">
                <Sparkles className="w-5 h-5 text-amber-500 shrink-0" />
                <p><strong>Pro Tip:</strong> {out.engagement_tip}</p>
              </div>
            )}
            
            <div className={`bento-card bg-white shadow-sm overflow-hidden theme-${form.platform} border-zinc-200 glass-card`}>
              <div className="p-4 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-primary/20 to-primary/40 border border-primary/20"></div>
                  <div>
                    <div className="text-sm font-semibold leading-none text-zinc-900">Your Brand</div>
                    <div className="text-[11px] text-zinc-500 mt-1 capitalize font-medium">{form.platform} • Just now</div>
                  </div>
                </div>
                <CopyButton text={out.posts.map(p => p.content + (p.hashtags?.length ? '\n\n' + p.hashtags.map(h=>`#${h}`).join(' ') : '')).join('\n\n---\n\n')} />
              </div>
              
              <div className="p-6 space-y-6">
                {out.posts.map((post, i) => (
                  <div key={i} className={form.platform === 'twitter' && i > 0 ? "pl-4 border-l-2 border-primary/30 ml-4" : ""}>
                    <p className="text-[15px] whitespace-pre-wrap leading-relaxed text-zinc-800 font-sans">{post.content}</p>
                    {post.hashtags?.length > 0 && (
                      <p className="mt-3 text-blue-600 text-[14px] font-medium">
                        {post.hashtags.map(h => `#${h} `)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
        {!out && !loading && (
          <div className="bento-card p-16 text-center border-dashed border-2 bg-white/50 border-zinc-200">
            <MessageSquare className="w-10 h-10 mx-auto text-zinc-300 mb-3" />
            <h3 className="font-display font-medium text-zinc-900">Social Media Generator</h3>
            <p className="text-sm text-zinc-500 mt-1">Select a platform and topic to create highly engaging posts.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function EmailGen({ selectedJob }) {
  const [form, setForm] = useState({ product: "", audience: "", sequence_type: "welcome" });
  const [out, setOut] = useState(null);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(1);

  useEffect(() => {
    if (selectedJob && selectedJob.type === 'email_sequence') {
      setForm(selectedJob.input || { product: "", audience: "", sequence_type: "welcome" });
      setOut(selectedJob.result || selectedJob.output);
    }
  }, [selectedJob]);
  
  const submit = async () => {
    setLoading(true); setOut(null);
    try { const { data } = await api.post("/ai/email-sequence", form); setOut(data); setExpanded(1); }
    finally { setLoading(false); }
  };
  
  return (
    <div className="grid lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 bento-card p-6 space-y-5 sticky top-0 h-fit shadow-sm bg-white border-zinc-200">
        <h3 className="font-display font-semibold text-lg flex items-center gap-2"><Mail className="w-4 h-4 text-primary"/> Email Sequence</h3>
        <Field label="Product / Service" value={form.product} onChange={(v) => setForm({ ...form, product: v })} placeholder="e.g. Pro Plan Upgrade" />
        <Field label="Target Audience" value={form.audience} onChange={(v) => setForm({ ...form, audience: v })} placeholder="e.g. Free Tier Users" />
        <SelectField label="Sequence Type" value={form.sequence_type} onChange={(v) => setForm({ ...form, sequence_type: v })} 
          options={[{value:"welcome", label:"Welcome (3 emails)"}, {value:"nurture", label:"Nurture (3 emails)"}, {value:"launch", label:"Launch (3 emails)"}, {value:"re-engagement", label:"Re-engagement (3 emails)"}]} />
        
        <button onClick={submit} disabled={loading || !form.product} className="btn-primary w-full py-2.5 rounded-md text-sm font-medium inline-flex items-center justify-center gap-2 mt-4 disabled:opacity-50">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />} Generate Sequence
        </button>
      </div>
      
      <div className="lg:col-span-7">
        {loading && <div className="bento-card p-8 bg-white shadow-sm border-zinc-200"><LoadingShimmer /></div>}
        {out?.emails && (
          <div className="space-y-4">
            {out.emails.map((email) => (
              <div key={email.email_number} className={`bento-card bg-white shadow-sm overflow-hidden transition-all duration-300 glass-card
                ${expanded === email.email_number ? 'ring-2 ring-primary border-primary shadow-md' : 'border-zinc-200 hover:border-primary/50'}`}>
                <div onClick={() => setExpanded(email.email_number)} className="p-4 flex items-center justify-between cursor-pointer hover:bg-zinc-50/50">
                  <div className="flex items-center gap-4">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-mono text-xs font-bold transition-colors
                      ${expanded === email.email_number ? 'bg-primary text-white' : 'bg-zinc-100 text-zinc-500'}`}>
                      {email.email_number}
                    </div>
                    <div>
                      <div className={`text-xs font-semibold mb-0.5 uppercase tracking-wider ${expanded === email.email_number ? 'text-primary' : 'text-zinc-500'}`}>Send: {email.send_delay}</div>
                      <div className="font-medium text-zinc-900 line-clamp-1">{email.subject_line}</div>
                    </div>
                  </div>
                  {expanded === email.email_number && (
                     <div onClick={(e) => e.stopPropagation()}>
                       <CopyButton text={`Subject: ${email.subject_line}\n\n${email.body}`} />
                     </div>
                  )}
                </div>
                
                {expanded === email.email_number && (
                  <div className="p-6 border-t border-zinc-100 bg-zinc-50/50">
                    <div className="mb-4 text-sm flex">
                      <span className="text-zinc-500 w-20 shrink-0 overline mt-0.5">Subject</span> 
                      <span className="font-semibold text-zinc-900 text-base">{email.subject_line}</span>
                    </div>
                    <div className="mb-6 text-sm flex">
                      <span className="text-zinc-500 w-20 shrink-0 overline mt-0.5">Preview</span> 
                      <span className="text-zinc-600 italic bg-white px-3 py-1 rounded border border-zinc-200 shadow-sm">{email.preview_text}</span>
                    </div>
                    <div className="p-6 bg-white border border-zinc-200 rounded-lg shadow-sm">
                      <p className="text-[15px] whitespace-pre-wrap leading-relaxed text-zinc-800 font-sans">{email.body}</p>
                      <div className="mt-8">
                        <button className="bg-primary text-white px-6 py-2.5 rounded font-medium text-sm hover:bg-primary/90 transition-all shadow-md shadow-primary/20">
                          {email.cta_text}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        {!out && !loading && (
          <div className="bento-card p-16 text-center border-dashed border-2 bg-white/50 border-zinc-200">
            <Mail className="w-10 h-10 mx-auto text-zinc-300 mb-3" />
            <h3 className="font-display font-medium text-zinc-900">Email Sequences</h3>
            <p className="text-sm text-zinc-500 mt-1">Generate multi-step email marketing flows tailored to your goals.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function LandingGen({ selectedJob }) {
  const [form, setForm] = useState({ product: "", audience: "", goal: "signups" });
  const [out, setOut] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (selectedJob && selectedJob.type === 'landing_page') {
      setForm(selectedJob.input || { product: "", audience: "", goal: "signups" });
      setOut(selectedJob.result || selectedJob.output);
    }
  }, [selectedJob]);
  
  const submit = async () => {
    setLoading(true); setOut(null);
    try { const { data } = await api.post("/ai/landing-page", form); setOut(data); }
    finally { setLoading(false); }
  };
  
  return (
    <div className="grid lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 bento-card p-6 space-y-5 sticky top-0 h-fit shadow-sm bg-white border-zinc-200">
        <h3 className="font-display font-semibold text-lg flex items-center gap-2"><LayoutTemplate className="w-4 h-4 text-primary"/> Landing Page</h3>
        <Field label="Product / Service" value={form.product} onChange={(v) => setForm({ ...form, product: v })} placeholder="e.g. NextGen Analytics" />
        <Field label="Target Audience" value={form.audience} onChange={(v) => setForm({ ...form, audience: v })} placeholder="e.g. Data Scientists" />
        <SelectField label="Goal" value={form.goal} onChange={(v) => setForm({ ...form, goal: v })} 
          options={[{value:"signups", label:"Lead Gen / Signups"}, {value:"sales", label:"Direct Sales"}, {value:"awareness", label:"Brand Awareness"}]} />
        
        <button onClick={submit} disabled={loading || !form.product} className="btn-primary w-full py-2.5 rounded-md text-sm font-medium inline-flex items-center justify-center gap-2 mt-4 disabled:opacity-50">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LayoutTemplate className="w-4 h-4" />} Generate Copy
        </button>
      </div>
      
      <div className="lg:col-span-7">
        {loading && <div className="bento-card p-8 bg-white shadow-sm border-zinc-200"><LoadingShimmer /></div>}
        {out && (
          <div className="bento-card bg-white shadow-lg overflow-hidden glass-card border-zinc-200 rounded-xl">
            {/* Mock Browser Header */}
            <div className="bg-zinc-100 p-3 flex items-center gap-2 border-b border-zinc-200/80">
              <div className="flex gap-1.5"><div className="w-3 h-3 rounded-full bg-red-400"></div><div className="w-3 h-3 rounded-full bg-amber-400"></div><div className="w-3 h-3 rounded-full bg-green-400"></div></div>
              <div className="flex-1 bg-white rounded h-6 mx-4 text-center text-[11px] text-zinc-400 font-mono leading-6 shadow-sm border border-zinc-200/50">preview.local/landing</div>
              <CopyButton text={JSON.stringify(out, null, 2)} />
            </div>
            
            <div className="h-[600px] overflow-y-auto">
              {/* Hero Section */}
              <div className="px-8 py-16 text-center bg-zinc-50 border-b border-zinc-100 relative overflow-hidden">
                <div className="absolute inset-0 opacity-40" style={{backgroundImage: 'radial-gradient(circle at center, #3b82f6 0%, transparent 70%)', transform: 'translateY(-50%)'}}></div>
                <div className="relative z-10">
                  <h1 className="font-display text-[2.5rem] leading-[1.1] font-bold text-zinc-900 mb-5 tracking-tight max-w-xl mx-auto text-balance">{out.hero_headline}</h1>
                  <p className="text-[1.1rem] text-zinc-600 mb-8 max-w-lg mx-auto text-balance leading-relaxed">{out.hero_subheadline}</p>
                  <button className="bg-zinc-900 text-white px-8 py-3.5 rounded-full font-semibold hover:bg-zinc-800 transition-colors shadow-lg">{out.cta_text}</button>
                  <p className="text-[11px] text-zinc-500 mt-6 font-bold uppercase tracking-widest">{out.social_proof}</p>
                </div>
              </div>
              
              {/* Features */}
              <div className="p-10 bg-white">
                <div className="grid sm:grid-cols-2 gap-8 max-w-2xl mx-auto">
                  {out.features?.map((f, i) => (
                    <div key={i} className="flex gap-4">
                      <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
                        <Sparkles className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-bold text-zinc-900 mb-1.5 text-base">{f.title}</h4>
                        <p className="text-[14px] text-zinc-600 leading-relaxed">{f.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              
              {/* FAQ */}
              <div className="p-10 bg-zinc-50 border-t border-zinc-100">
                <h3 className="font-display text-2xl font-bold text-center mb-8 text-zinc-900">Frequently Asked Questions</h3>
                <div className="max-w-2xl mx-auto space-y-4">
                  {out.faq?.map((q, i) => (
                    <div key={i} className="bg-white p-5 rounded-lg border border-zinc-200 shadow-sm">
                      <h4 className="font-bold text-zinc-900 mb-2">{q.question}</h4>
                      <p className="text-[14px] text-zinc-600">{q.answer}</p>
                    </div>
                  ))}
                </div>
              </div>
              
              {/* Closing */}
              <div className="p-16 text-center bg-zinc-900 text-white">
                <h2 className="font-display text-3xl font-bold mb-8">{out.closing_headline}</h2>
                <button className="bg-white text-zinc-900 px-8 py-3.5 rounded-full font-semibold hover:bg-zinc-100 transition-colors shadow-lg">{out.cta_text}</button>
              </div>
            </div>
          </div>
        )}
        {!out && !loading && (
          <div className="bento-card p-16 text-center border-dashed border-2 bg-white/50 border-zinc-200">
            <LayoutTemplate className="w-10 h-10 mx-auto text-zinc-300 mb-3" />
            <h3 className="font-display font-medium text-zinc-900">Landing Page Copy</h3>
            <p className="text-sm text-zinc-500 mt-1">Generate a full landing page structure with hero, features, and FAQs.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function VoiceGen({ selectedJob }) {
  const [form, setForm] = useState({ brand_name: "", industry: "", values: "", target_audience: "" });
  const [out, setOut] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (selectedJob && selectedJob.type === 'brand_voice') {
      let restoredForm = { ...selectedJob.input };
      if (Array.isArray(restoredForm.values)) restoredForm.values = restoredForm.values.join(', ');
      setForm(restoredForm);
      setOut(selectedJob.result || selectedJob.output);
    }
  }, [selectedJob]);
  
  const submit = async () => {
    setLoading(true); setOut(null);
    try { 
      const payload = { ...form, values: form.values.split(',').map(s=>s.trim()).filter(Boolean) };
      const { data } = await api.post("/ai/brand-voice", payload); 
      setOut(data); 
    }
    finally { setLoading(false); }
  };
  
  return (
    <div className="grid lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 bento-card p-6 space-y-5 sticky top-0 h-fit shadow-sm bg-white border-zinc-200">
        <h3 className="font-display font-semibold text-lg flex items-center gap-2"><Mic className="w-4 h-4 text-primary"/> Brand Voice</h3>
        <Field label="Brand Name" value={form.brand_name} onChange={(v) => setForm({ ...form, brand_name: v })} placeholder="e.g. Acme Corp" />
        <Field label="Industry" value={form.industry} onChange={(v) => setForm({ ...form, industry: v })} placeholder="e.g. SaaS / B2B" />
        <Field type="textarea" label="Core Values (comma separated)" value={form.values} onChange={(v) => setForm({ ...form, values: v })} placeholder="Innovation, Trust, Speed" />
        <Field type="textarea" label="Target Audience" value={form.target_audience} onChange={(v) => setForm({ ...form, target_audience: v })} placeholder="Enterprise decision makers" />
        
        <button onClick={submit} disabled={loading || !form.brand_name} className="btn-primary w-full py-2.5 rounded-md text-sm font-medium inline-flex items-center justify-center gap-2 mt-4 disabled:opacity-50">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mic className="w-4 h-4" />} Analyze Voice
        </button>
      </div>
      
      <div className="lg:col-span-7">
        {loading && <div className="bento-card p-8 bg-white shadow-sm border-zinc-200"><LoadingShimmer /></div>}
        {out && (
          <div className="bento-card bg-white shadow-lg overflow-hidden glass-card border-zinc-200">
            <div className="bg-zinc-900 p-8 text-white relative">
              <div className="absolute top-4 right-4">
                <CopyButton text={JSON.stringify(out, null, 2)} />
              </div>
              <h2 className="font-display text-2xl font-bold mb-3">Voice & Tone Profile</h2>
              <p className="text-zinc-300 text-[15px] font-medium border-l-2 border-primary pl-4 italic">"{out.sample_tagline}"</p>
            </div>
            
            <div className="p-8 space-y-8">
              <div>
                <h4 className="overline text-primary mb-3">Personality</h4>
                <p className="text-base leading-relaxed text-zinc-800">{out.voice_personality}</p>
              </div>
              
              <div>
                <h4 className="overline text-primary mb-4">Core Attributes</h4>
                <div className="grid sm:grid-cols-2 gap-4">
                  {out.tone_attributes?.map((attr, i) => (
                    <div key={i} className="p-4 bg-white rounded-lg border border-zinc-200 shadow-sm">
                      <div className="flex justify-between items-center mb-2">
                        <span className="font-bold text-zinc-900">{attr.attribute}</span>
                        <div className="flex gap-0.5">
                          {[...Array(10)].map((_,j) => <div key={j} className={`w-[5px] h-3 rounded-full ${j < attr.intensity ? 'bg-primary' : 'bg-zinc-200'}`}></div>)}
                        </div>
                      </div>
                      <p className="text-[13px] text-zinc-600 leading-snug">{attr.description}</p>
                    </div>
                  ))}
                </div>
              </div>
              
              <div className="grid sm:grid-cols-2 gap-6">
                <div className="bg-emerald-50 border border-emerald-200 p-5 rounded-lg shadow-sm">
                  <h4 className="font-bold text-emerald-900 mb-4 flex items-center gap-2 border-b border-emerald-200/50 pb-2"><Check className="w-4 h-4"/> Sounds Like Us</h4>
                  <ul className="space-y-3 text-[14px] text-emerald-800 font-medium">
                    {out.do_phrases?.map((ph, i) => <li key={i} className="flex gap-2 items-start"><span className="text-emerald-500 mt-0.5">✓</span> <span>"{ph}"</span></li>)}
                  </ul>
                </div>
                <div className="bg-rose-50 border border-rose-200 p-5 rounded-lg shadow-sm">
                  <h4 className="font-bold text-rose-900 mb-4 flex items-center gap-2 border-b border-rose-200/50 pb-2"><span className="text-rose-500 font-bold text-lg leading-none">×</span> Not Like Us</h4>
                  <ul className="space-y-3 text-[14px] text-rose-800 font-medium">
                    {out.dont_phrases?.map((ph, i) => <li key={i} className="flex gap-2 items-start"><span className="text-rose-500 mt-0.5">✗</span> <span>"{ph}"</span></li>)}
                  </ul>
                </div>
              </div>
              
              <div className="bg-zinc-50 p-6 rounded-lg border border-zinc-200 shadow-sm">
                <h4 className="overline text-primary mb-3">In Practice (Email)</h4>
                <p className="text-[15px] text-zinc-800 font-medium">"{out.sample_email_opener}"</p>
                <div className="h-px bg-zinc-200 my-4"></div>
                <h4 className="overline text-primary mb-3">In Practice (Social)</h4>
                <p className="text-[15px] text-zinc-800 font-medium">"{out.sample_social_post}"</p>
              </div>
            </div>
          </div>
        )}
        {!out && !loading && (
          <div className="bento-card p-16 text-center border-dashed border-2 bg-white/50 border-zinc-200">
            <Mic className="w-10 h-10 mx-auto text-zinc-300 mb-3" />
            <h3 className="font-display font-medium text-zinc-900">Brand Voice Analyzer</h3>
            <p className="text-sm text-zinc-500 mt-1">Define and codify your brand's verbal identity.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function CompetitorGen({ selectedJob }) {
  const [form, setForm] = useState({ your_brand: "", industry: "", region: "India", competitors: [] });
  const [compInput, setCompInput] = useState("");
  const [jobId, setJobId] = useState(null);
  const [out, setOut] = useState(null);
  const [loading, setLoading] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [history, setHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    if (selectedJob && selectedJob.type === 'competitor_analysis') {
      setForm(selectedJob.input || { your_brand: "", industry: "", region: "India", competitors: [] });
      setOut(selectedJob.result || selectedJob.output);
      setShowHistory(false);
    }
  }, [selectedJob]);

  const fetchHistory = async () => {
    try {
      const { data } = await api.get("/ai/competitor-analyses");
      setHistory(data || []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const addCompetitor = (e) => {
    e.preventDefault();
    if (compInput.trim() && !form.competitors.includes(compInput.trim())) {
      setForm({ ...form, competitors: [...form.competitors, compInput.trim()] });
      setCompInput("");
    }
  };

  const removeComp = (c) => setForm({ ...form, competitors: form.competitors.filter(x => x !== c) });

  const submit = async () => {
    if (!form.your_brand || form.competitors.length === 0 || !form.industry) return;
    setLoading(true); setOut(null); setJobId(null); setStatusText("Initializing analysis...");
    try {
      const { data } = await api.post("/ai/competitor-analysis", form);
      setJobId(data.job_id);
    } catch(e) {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!jobId) return;
    const interval = setInterval(async () => {
      try {
        const { data } = await api.get(`/ai/jobs`);
        const job = data.find(j => j.id === jobId);
        if (job) {
          if (job.status === "completed") {
            setOut(job.result);
            setLoading(false);
            setJobId(null);
            fetchHistory();
            clearInterval(interval);
          } else if (job.status === "failed") {
            setLoading(false);
            setJobId(null);
            clearInterval(interval);
          } else {
            setStatusText("Scanning competitor footprint...");
          }
        }
      } catch (e) {
        // ignore
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [jobId]);

  if (out && !loading) {
    return (
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="flex items-center justify-between">
          <button onClick={() => setOut(null)} className="text-sm font-medium text-zinc-500 hover:text-zinc-900 flex items-center gap-1">
            &larr; Back to Input
          </button>
          <div className="flex gap-2">
            <CopyButton text={JSON.stringify(out, null, 2)} />
            <button onClick={() => setOut(null)} className="btn-primary px-4 py-2 rounded text-sm font-medium">New Analysis</button>
          </div>
        </div>

        {/* Exec Summary */}
        <div className="bento-card p-8 bg-gradient-to-br from-zinc-900 to-black text-white shadow-lg border-none relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8 opacity-10"><TrendingUp className="w-32 h-32" /></div>
          <h2 className="font-display text-2xl font-bold mb-4 relative z-10">Executive Summary</h2>
          <p className="text-zinc-300 text-lg leading-relaxed relative z-10 max-w-3xl">{out.summary}</p>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* SWOT */}
          <div className="bento-card bg-white shadow-sm border-zinc-200 overflow-hidden flex flex-col">
            <div className="p-4 border-b border-zinc-100 bg-zinc-50 font-semibold text-zinc-900 flex items-center gap-2">
              <LayoutTemplate className="w-4 h-4 text-primary" /> SWOT Analysis
            </div>
            <div className="grid grid-cols-2 grid-rows-2 flex-1">
              <div className="p-5 border-r border-b border-zinc-100 bg-emerald-50/30">
                <h4 className="text-sm font-bold text-emerald-800 mb-3 flex items-center gap-2">Strengths</h4>
                <ul className="space-y-2 text-[13px] text-zinc-700">
                  {out.swot?.strengths?.map((s,i) => <li key={i} className="flex gap-2"><span className="text-emerald-500 mt-0.5">•</span><span>{s}</span></li>)}
                </ul>
              </div>
              <div className="p-5 border-b border-zinc-100 bg-rose-50/30">
                <h4 className="text-sm font-bold text-rose-800 mb-3 flex items-center gap-2">Weaknesses</h4>
                <ul className="space-y-2 text-[13px] text-zinc-700">
                  {out.swot?.weaknesses?.map((s,i) => <li key={i} className="flex gap-2"><span className="text-rose-500 mt-0.5">•</span><span>{s}</span></li>)}
                </ul>
              </div>
              <div className="p-5 border-r border-zinc-100 bg-blue-50/30">
                <h4 className="text-sm font-bold text-blue-800 mb-3 flex items-center gap-2">Opportunities</h4>
                <ul className="space-y-2 text-[13px] text-zinc-700">
                  {out.swot?.opportunities?.map((s,i) => <li key={i} className="flex gap-2"><span className="text-blue-500 mt-0.5">•</span><span>{s}</span></li>)}
                </ul>
              </div>
              <div className="p-5 bg-amber-50/30">
                <h4 className="text-sm font-bold text-amber-800 mb-3 flex items-center gap-2">Threats</h4>
                <ul className="space-y-2 text-[13px] text-zinc-700">
                  {out.swot?.threats?.map((s,i) => <li key={i} className="flex gap-2"><span className="text-amber-500 mt-0.5">•</span><span>{s}</span></li>)}
                </ul>
              </div>
            </div>
          </div>

          {/* Positioning & Tone */}
          <div className="space-y-8">
            <div className="bento-card bg-primary/5 border-primary/20 p-6 shadow-sm">
              <h3 className="font-display font-semibold text-primary flex items-center gap-2 mb-3">
                <Target className="w-5 h-5" /> Positioning Gap (Where YOU Win)
              </h3>
              <p className="text-zinc-800 font-medium leading-relaxed">{out.positioning_gap}</p>
            </div>
            
            <div className="bento-card p-6 bg-white shadow-sm border-zinc-200">
              <h3 className="font-semibold text-zinc-900 mb-4 text-sm uppercase tracking-wider">Recommended Tone</h3>
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-zinc-100 text-zinc-800 rounded-full font-medium text-sm">
                <Mic className="w-4 h-4 text-zinc-500" /> {out.recommended_tone}
              </div>
            </div>
          </div>
        </div>

        {/* Insights */}
        <div className="bento-card bg-white shadow-sm border-zinc-200 overflow-hidden">
          <div className="p-4 border-b border-zinc-100 bg-zinc-50 font-semibold text-zinc-900 flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-amber-500" /> Key Insights
          </div>
          <div className="p-6 grid sm:grid-cols-2 gap-4">
            {out.insights?.map((ins, i) => (
              <div key={i} className="flex gap-3 items-start p-4 bg-zinc-50 rounded-lg border border-zinc-100">
                <div className="w-6 h-6 rounded-full bg-white border border-zinc-200 flex items-center justify-center text-xs font-bold text-zinc-500 shrink-0 shadow-sm">{i+1}</div>
                <div className="flex flex-col gap-1.5">
                  <p className="text-sm text-zinc-700 leading-relaxed">{typeof ins === 'string' ? ins : ins.point}</p>
                  {ins.impact && (
                    <span className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">
                      Impact: <span className={ins.impact === 'high' ? 'text-rose-600' : ins.impact === 'medium' ? 'text-amber-600' : 'text-blue-600'}>{ins.impact}</span>
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Ad Angles */}
        <div className="space-y-4">
          <h3 className="font-display font-bold text-xl text-zinc-900 flex items-center gap-2">
            <Zap className="w-5 h-5 text-primary" /> Ad Angles
          </h3>
          <div className="grid sm:grid-cols-3 gap-4">
            {out.ad_angles?.map((angle, i) => (
              <div key={i} className="bento-card p-5 bg-white shadow-sm border-zinc-200 flex flex-col h-full hover:border-primary/50 transition-colors cursor-pointer">
                <div className="text-[10px] font-bold uppercase tracking-widest text-primary mb-2">Angle {i+1}</div>
                <h4 className="font-bold text-zinc-900 mb-2 leading-snug">{angle.angle || angle.title || angle}</h4>
                <p className="text-xs text-zinc-600 leading-relaxed flex-1">{angle.rationale || ""}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Headlines */}
        <div className="space-y-4">
          <h3 className="font-display font-bold text-xl text-zinc-900">Suggested Headlines</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            {out.headline_suggestions?.map((h, i) => {
              const tierStr = typeof h === 'string' ? 'Medium' : h.tier || 'Medium';
              const textStr = typeof h === 'string' ? h : h.text || h.headline || h;
              const isHigh = tierStr.toLowerCase() === 'high';
              const isLow = tierStr.toLowerCase() === 'low';
              return (
              <div key={i} className="flex items-center justify-between p-4 bg-white rounded-lg border border-zinc-200 shadow-sm">
                <div className="flex items-center gap-3">
                  <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${isHigh ? 'bg-rose-100 text-rose-700' : isLow ? 'bg-zinc-100 text-zinc-600' : 'bg-blue-100 text-blue-700'}`}>
                    {isHigh ? '🔥 High' : isLow ? '📊 Low' : '⚡ Med'} CTR
                  </span>
                  <span className="text-sm font-semibold text-zinc-800">{textStr}</span>
                </div>
                <CopyButton text={textStr} />
              </div>
              );
            })}
          </div>
        </div>

        {/* Ad Copy Templates */}
        <div className="space-y-4">
          <h3 className="font-display font-bold text-xl text-zinc-900 flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-primary" /> Ad Copy Texts
          </h3>
          <div className="grid gap-4">
            {out.primary_text_suggestions?.map((t, i) => {
              const text = typeof t === 'string' ? t : t.text || t.copy || t;
              return (
              <div key={i} className="p-5 bg-white rounded-lg border border-zinc-200 shadow-sm flex items-start gap-4 group">
                <div className="flex-1 text-[15px] text-zinc-700 leading-relaxed whitespace-pre-wrap">{text}</div>
                <div className="opacity-0 group-hover:opacity-100 transition-opacity"><CopyButton text={text} /></div>
              </div>
              );
            })}
          </div>
        </div>

        {/* Next Actions */}
        <div className="bento-card p-6 bg-zinc-900 text-white shadow-lg border-none mt-8">
          <h3 className="font-display font-bold text-lg mb-6 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-400" /> Immediate Next Actions
          </h3>
          <div className="grid sm:grid-cols-3 gap-6">
            {out.next_actions?.map((act, i) => (
              <div key={i} className="flex gap-4">
                <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center font-mono font-bold text-sm shrink-0">{i+1}</div>
                <div className="flex-1">
                  <p className="text-sm text-zinc-300 leading-relaxed font-medium">{typeof act === 'string' ? act : act.action}</p>
                  {act.expected_outcome && <p className="text-xs text-zinc-500 mt-1">Outcome: {act.expected_outcome}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid lg:grid-cols-12 gap-8 relative">
      <div className="lg:col-span-5 bento-card p-6 space-y-5 sticky top-0 h-fit shadow-sm bg-white border-zinc-200">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-semibold text-lg flex items-center gap-2"><TrendingUp className="w-4 h-4 text-primary"/> Competitor Analysis</h3>
          <button onClick={() => setShowHistory(!showHistory)} className="text-xs font-medium text-primary bg-primary/10 px-2 py-1 rounded">History ({history.length})</button>
        </div>
        
        <Field label="Your Brand Name" value={form.your_brand} onChange={(v) => setForm({ ...form, your_brand: v })} placeholder="e.g. Bizleap" />
        <Field label="Industry" value={form.industry} onChange={(v) => setForm({ ...form, industry: v })} placeholder="e.g. SaaS / B2B Marketing" />
        <SelectField label="Region / Market" value={form.region} onChange={(v) => setForm({ ...form, region: v })} 
          options={[{value:"India", label:"India"}, {value:"Global", label:"Global"}, {value:"US", label:"US"}, {value:"EU", label:"EU"}, {value:"SEA", label:"SEA"}]} />
        
        <div>
          <span className="overline text-zinc-500 mb-1.5 block">Competitor Names</span>
          <div className="flex gap-2 mb-3">
            <input value={compInput} onChange={(e) => setCompInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addCompetitor(e)} 
              placeholder="e.g. HubSpot" className="flex-1 px-3 py-2 bg-white border border-zinc-300 rounded text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all" />
            <button onClick={addCompetitor} className="bg-zinc-100 px-4 rounded text-sm font-medium hover:bg-zinc-200 transition-colors">Add</button>
          </div>
          <div className="flex flex-wrap gap-2">
            {form.competitors.map(c => (
              <div key={c} className="flex items-center gap-1.5 bg-primary/10 text-primary px-2.5 py-1 rounded-full text-xs font-medium">
                {c} <button onClick={() => removeComp(c)} className="hover:text-primary/70"><X className="w-3 h-3" /></button>
              </div>
            ))}
          </div>
        </div>

        <button onClick={submit} disabled={loading || !form.your_brand || form.competitors.length === 0 || !form.industry} className="btn-primary w-full py-2.5 rounded-md text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-50 mt-4">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <TrendingUp className="w-4 h-4" />} {loading ? "Analyzing..." : "Analyze"}
        </button>
      </div>
      
      <div className="lg:col-span-7">
        {loading && (
          <div className="bento-card p-12 bg-white shadow-sm border-zinc-200 text-center space-y-6">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6">
              <Loader2 className="w-8 h-8 text-primary animate-spin" />
            </div>
            <h3 className="font-display font-semibold text-xl text-zinc-900">{statusText || "Running Analysis..."}</h3>
            <div className="w-full bg-zinc-100 rounded-full h-2 mt-6 overflow-hidden">
              <div className="bg-primary h-2 rounded-full animate-shimmer" style={{ width: '60%' }}></div>
            </div>
            <p className="text-sm text-zinc-500 max-w-sm mx-auto mt-4">This usually takes about 20-30 seconds. Claude is analyzing competitor footprint, ad libraries, and positioning.</p>
          </div>
        )}
        
        {!loading && !showHistory && (
          <div className="bento-card p-16 text-center border-dashed border-2 bg-white/50 border-zinc-200 h-full flex flex-col items-center justify-center">
            <TrendingUp className="w-10 h-10 mx-auto text-zinc-300 mb-3" />
            <h3 className="font-display font-medium text-zinc-900">Competitor Intelligence</h3>
            <p className="text-sm text-zinc-500 mt-1 max-w-sm">Add your top competitors to generate a complete SWOT, positioning gap, and actionable ad angles.</p>
          </div>
        )}

        {!loading && showHistory && (
          <div className="bento-card p-6 bg-white shadow-sm border-zinc-200 animate-in fade-in slide-in-from-bottom-4">
            <h3 className="font-display font-semibold text-lg mb-4 flex items-center gap-2">Past Analyses</h3>
            <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2">
              {history.length === 0 ? (
                <div className="text-center py-8 text-sm text-zinc-500">No past analyses found.</div>
              ) : (
                history.map(h => (
                  <div key={h.id} onClick={() => setOut(h.result)} className="p-4 border border-zinc-100 rounded-lg hover:border-primary/40 cursor-pointer transition-colors bg-zinc-50/50 flex justify-between items-center group">
                    <div>
                      <div className="font-semibold text-sm text-zinc-900 mb-1">{h.input?.your_brand || 'Brand'} vs {h.input?.competitors?.join(', ')}</div>
                      <div className="text-xs text-zinc-500">{new Date(h.created_at).toLocaleString()}</div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-300 group-hover:text-primary" />
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ====== AD RUN TAB ======
const PLATFORMS = [
  { value: "meta", label: "Meta (Facebook/Instagram)" },
  { value: "google", label: "Google Ads" },
  { value: "instagram", label: "Instagram Only" },
];

const OBJECTIVES = [
  { value: "leads", label: "Lead Generation" },
  { value: "sales", label: "Sales / Conversions" },
  { value: "awareness", label: "Brand Awareness" },
];

function AdRunGen() {
  const [form, setForm] = useState({
    name: "",
    platform: "meta",
    objective: "leads",
    daily_budget: 500,
    duration_days: 7,
    target_cities: "",
    creative_headline: "",
    creative_body: "",
  });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [err, setErr] = useState("");

  const submit = async () => {
    setErr(""); setLoading(true); setResult(null);
    try {
      const payload = {
        ...form,
        daily_budget: parseFloat(form.daily_budget) || 500,
        duration_days: parseInt(form.duration_days) || 7,
        target_cities: form.target_cities.split(",").map(s => s.trim()).filter(Boolean),
      };
      const { data } = await api.post("/ad-runs", payload);
      setResult(data);
    } catch (e) {
      setErr(e?.response?.data?.detail || "Failed to create ad run");
    } finally { setLoading(false); }
  };

  const totalBudget = (parseFloat(form.daily_budget) || 0) * (parseInt(form.duration_days) || 0);

  return (
    <div className="grid lg:grid-cols-12 gap-8">
      {/* Form */}
      <div className="lg:col-span-5 space-y-5">
        <div className="bento-card p-6 bg-white shadow-sm border-zinc-200 space-y-5">
          <h3 className="font-display font-semibold text-lg flex items-center gap-2">
            <Play className="w-4 h-4 text-primary" /> Launch Ad Run
          </h3>
          <Field label="Campaign Name" value={form.name} onChange={v => setForm({...form, name: v})} placeholder="e.g. Summer Sale — Meta" />
          <SelectField label="Platform" value={form.platform} onChange={v => setForm({...form, platform: v})} options={PLATFORMS} />
          <SelectField label="Objective" value={form.objective} onChange={v => setForm({...form, objective: v})} options={OBJECTIVES} />
          <div className="grid grid-cols-2 gap-4">
            <Field label="Daily Budget (₹)" value={form.daily_budget} onChange={v => setForm({...form, daily_budget: v})} placeholder="500" />
            <Field label="Duration (days)" value={form.duration_days} onChange={v => setForm({...form, duration_days: v})} placeholder="7" />
          </div>
          <Field label="Target Cities (comma sep.)" value={form.target_cities} onChange={v => setForm({...form, target_cities: v})} placeholder="Mumbai, Delhi, Pune" />

          {/* Budget preview */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 flex items-center justify-between">
            <span className="text-sm text-blue-700 font-medium">Total budget</span>
            <span className="font-mono font-bold text-blue-900 text-lg">₹{totalBudget.toLocaleString()}</span>
          </div>
        </div>

        <div className="bento-card p-6 bg-white shadow-sm border-zinc-200 space-y-4">
          <h4 className="font-display font-semibold text-base">Creative Copy</h4>
          <Field label="Headline" value={form.creative_headline} onChange={v => setForm({...form, creative_headline: v})} placeholder="Grow 3x faster with Bizleap" />
          <Field type="textarea" label="Primary Text" value={form.creative_body} onChange={v => setForm({...form, creative_body: v})} placeholder="Describe your offer..." />
        </div>

        {err && <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{err}</div>}

        <button onClick={submit} disabled={loading || !form.name}
          data-testid="adrun-submit"
          className="btn-primary w-full py-3 rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-50">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
          {loading ? "Creating…" : "Create Ad Run"}
        </button>
      </div>

      {/* Result */}
      <div className="lg:col-span-7">
        {result ? (
          <div className="bento-card bg-white shadow-lg border-zinc-200 overflow-hidden rounded-xl">
            <div className="bg-gradient-to-r from-[#0A0A0B] to-[#1a1a2e] p-6 text-white">
              <div className="flex items-center justify-between mb-2">
                <span className="overline text-zinc-400">AD RUN CREATED</span>
                <span className={`text-[11px] font-bold uppercase px-2.5 py-1 rounded-full ${
                  result.status === 'active' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
                  'bg-zinc-700 text-zinc-300 border border-zinc-600'
                }`}>{result.status}</span>
              </div>
              <h2 className="font-display text-2xl font-bold tracking-tight">{result.name}</h2>
              <p className="text-zinc-400 text-sm mt-1">{result.platform?.toUpperCase()} • {result.objective}</p>
            </div>
            <div className="p-6 grid grid-cols-2 gap-4">
              <Kpi icon={DollarSign} label="Daily Budget" value={`₹${result.daily_budget?.toLocaleString()}`} />
              <Kpi icon={TrendingUp} label="Total Budget" value={`₹${result.total_budget?.toLocaleString()}`} />
              <Kpi icon={Eye} label="Duration" value={`${result.duration_days} days`} />
              <Kpi icon={Users} label="Cities" value={result.target_cities?.length ? result.target_cities.join(", ") : "All India"} />
            </div>
            {result.creative_headline && (
              <div className="px-6 pb-6">
                <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-4">
                  <div className="text-xs text-zinc-500 font-bold uppercase tracking-wider mb-2">Creative Preview</div>
                  <div className="font-semibold text-zinc-900 mb-1">{result.creative_headline}</div>
                  {result.creative_body && <p className="text-sm text-zinc-600">{result.creative_body}</p>}
                </div>
              </div>
            )}
            <div className="px-6 pb-6">
              <p className="text-xs text-zinc-400">Ad run created. Head to <strong>Ad Manager</strong> tab to start it.</p>
            </div>
          </div>
        ) : (
          <div className="bento-card p-16 text-center border-dashed border-2 bg-white/50 border-zinc-200">
            <Play className="w-10 h-10 mx-auto text-zinc-300 mb-3" />
            <h3 className="font-display font-medium text-zinc-900">Ad Run Launcher</h3>
            <p className="text-sm text-zinc-500 mt-1">Configure your ad run details on the left and click Create.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function Kpi({ icon: Icon, label, value }) {
  return (
    <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-4">
      <div className="flex items-center gap-2 mb-2">
        <Icon className="w-4 h-4 text-zinc-400" />
        <span className="text-xs text-zinc-500 font-medium uppercase tracking-wider">{label}</span>
      </div>
      <div className="font-display font-bold text-lg text-zinc-900 truncate">{value}</div>
    </div>
  );
}


// ====== AD MANAGER TAB ======
const STATUS_STYLES = {
  active: "bg-emerald-100 text-emerald-700 border-emerald-200",
  paused: "bg-amber-100 text-amber-700 border-amber-200",
  stopped: "bg-red-100 text-red-700 border-red-200",
  draft: "bg-zinc-100 text-zinc-600 border-zinc-200",
};

function AdManagerDash() {
  const [runs, setRuns] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);

  const fetchData = async () => {
    try {
      const [runsRes, summaryRes] = await Promise.all([
        api.get("/ad-runs"),
        api.get("/ad-manager/summary"),
      ]);
      setRuns(runsRes.data || []);
      setSummary(summaryRes.data);
    } catch (e) {
      console.error("Ad manager fetch failed", e);
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, []);

  const doAction = async (runId, action) => {
    setActionLoading(`${runId}-${action}`);
    try {
      await api.patch(`/ad-runs/${runId}/action`, { action });
      await fetchData();
    } finally { setActionLoading(null); }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-32 bg-zinc-200 animate-shimmer rounded-xl" />
        <div className="h-24 bg-zinc-200 animate-shimmer rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary KPIs */}
      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <SummaryKpi icon={Play} label="Total Runs" value={summary.total_runs} accent="blue" />
          <SummaryKpi icon={TrendingUp} label="Active" value={summary.active_runs} accent="green" />
          <SummaryKpi icon={Eye} label="Impressions" value={(summary.totals?.impressions || 0).toLocaleString()} accent="purple" />
          <SummaryKpi icon={DollarSign} label="Total Spend" value={`₹${(summary.totals?.spend || 0).toLocaleString()}`} accent="amber" />
        </div>
      )}

      {/* Runs Table */}
      <div className="bento-card bg-white shadow-sm border-zinc-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-zinc-100 bg-zinc-50/80 flex items-center justify-between">
          <div className="font-display font-semibold text-zinc-900">Ad Runs</div>
          <button onClick={fetchData} className="text-zinc-400 hover:text-zinc-700 transition-colors p-1.5 rounded-lg hover:bg-zinc-100">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        {runs.length === 0 ? (
          <div className="p-16 text-center">
            <BarChart2 className="w-10 h-10 mx-auto text-zinc-300 mb-3" />
            <h3 className="font-display font-medium text-zinc-900">No ad runs yet</h3>
            <p className="text-sm text-zinc-500 mt-1">Create your first ad run from the Ad Run tab.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 text-left">
                  {["Name", "Platform", "Status", "Impressions", "Clicks", "Leads", "Spend", "CTR", "Actions"].map(h => (
                    <th key={h} className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-400">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {runs.map(run => (
                  <tr key={run.id} className="border-b border-zinc-50 hover:bg-zinc-50/50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-zinc-900 max-w-[180px] truncate">{run.name}</div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">{run.objective}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs bg-zinc-100 text-zinc-700 px-2 py-0.5 rounded uppercase">{run.platform}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${STATUS_STYLES[run.status] || STATUS_STYLES.draft}`}>
                        {run.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-zinc-700">{(run.metrics?.impressions || 0).toLocaleString()}</td>
                    <td className="px-4 py-3 font-mono text-zinc-700">{(run.metrics?.clicks || 0).toLocaleString()}</td>
                    <td className="px-4 py-3 font-mono text-emerald-700 font-semibold">{(run.metrics?.leads || 0).toLocaleString()}</td>
                    <td className="px-4 py-3 font-mono text-zinc-700">₹{(run.metrics?.spend || 0).toLocaleString()}</td>
                    <td className="px-4 py-3 font-mono text-zinc-700">{run.metrics?.ctr || 0}%</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        {run.status === "draft" && (
                          <ActionBtn icon={Play} label="Start" color="emerald"
                            loading={actionLoading === `${run.id}-start`}
                            onClick={() => doAction(run.id, "start")} />
                        )}
                        {run.status === "active" && (
                          <ActionBtn icon={Pause} label="Pause" color="amber"
                            loading={actionLoading === `${run.id}-pause`}
                            onClick={() => doAction(run.id, "pause")} />
                        )}
                        {run.status === "paused" && (
                          <ActionBtn icon={Play} label="Resume" color="emerald"
                            loading={actionLoading === `${run.id}-resume`}
                            onClick={() => doAction(run.id, "resume")} />
                        )}
                        {(run.status === "active" || run.status === "paused") && (
                          <ActionBtn icon={Square} label="Stop" color="red"
                            loading={actionLoading === `${run.id}-stop`}
                            onClick={() => doAction(run.id, "stop")} />
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Platform breakdown */}
      {summary?.platform_breakdown?.length > 0 && (
        <div className="bento-card bg-white shadow-sm border-zinc-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-zinc-100 bg-zinc-50/80">
            <div className="font-display font-semibold text-zinc-900">Platform Breakdown</div>
          </div>
          <div className="p-6 grid sm:grid-cols-3 gap-4">
            {summary.platform_breakdown.map(p => (
              <div key={p.platform} className="bg-zinc-50 border border-zinc-200 rounded-lg p-4">
                <div className="font-mono text-xs font-bold uppercase text-zinc-500 mb-3">{p.platform}</div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-zinc-500">Runs</span><span className="font-semibold">{p.runs}</span></div>
                  <div className="flex justify-between"><span className="text-zinc-500">Spend</span><span className="font-semibold">₹{p.spend?.toLocaleString()}</span></div>
                  <div className="flex justify-between"><span className="text-zinc-500">Leads</span><span className="font-semibold text-emerald-700">{p.leads}</span></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryKpi({ icon: Icon, label, value, accent }) {
  const accents = {
    blue: "bg-blue-50 border-blue-100 text-blue-600",
    green: "bg-emerald-50 border-emerald-100 text-emerald-600",
    purple: "bg-purple-50 border-purple-100 text-purple-600",
    amber: "bg-amber-50 border-amber-100 text-amber-600",
  };
  return (
    <div className="bento-card bg-white shadow-sm border-zinc-200 rounded-xl p-5">
      <div className={`w-9 h-9 rounded-lg border flex items-center justify-center mb-3 ${accents[accent]}`}>
        <Icon className="w-4 h-4" />
      </div>
      <div className="text-xs text-zinc-500 font-medium uppercase tracking-wider mb-1">{label}</div>
      <div className="font-display text-2xl font-bold text-zinc-900">{value}</div>
    </div>
  );
}

function ActionBtn({ icon: Icon, label, color, loading, onClick }) {
  const colors = {
    emerald: "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border-emerald-200",
    amber: "bg-amber-50 text-amber-700 hover:bg-amber-100 border-amber-200",
    red: "bg-red-50 text-red-700 hover:bg-red-100 border-red-200",
  };
  return (
    <button onClick={onClick} disabled={loading} title={label}
      className={`p-1.5 rounded-md border text-xs font-medium transition-colors disabled:opacity-50 ${colors[color]}`}>
      {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Icon className="w-3.5 h-3.5" />}
    </button>
  );
}
