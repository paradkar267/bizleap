import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Sparkles, Zap, TrendingUp, Target, MessageSquareText, BarChart3, ChevronRight, Check } from "lucide-react";

const LOGO_URL_BUSINESS = "https://images.unsplash.com/photo-1771244678811-50c22f17c791?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzMzl8MHwxfHNlYXJjaHwzfHxpbmRpYW4lMjBidXNpbmVzcyUyMG93bmVyJTIwb2ZmaWNlfGVufDB8fHx8MTc4MDU5MTg0N3ww&ixlib=rb-4.1.0&q=85";
const DASHBOARD_ABSTRACT = "https://images.unsplash.com/photo-1686061594225-3e92c0cd51b0?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzMjV8MHwxfHNlYXJjaHwzfHxzdGFydHVwJTIwZGFzaGJvYXJkJTIwYWJzdHJhY3R8ZW58MHx8fHwxNzgwNTkxODQ3fDA&ixlib=rb-4.1.0&q=85";

const AVATARS = [
  "https://images.unsplash.com/photo-1494790108377-be9c29b29330?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzNzl8MHwxfHNlYXJjaHwzfHxwcm9mZXNzaW9uYWwlMjBoZWFkc2hvdCUyMHBvcnRyYWl0fGVufDB8fHx8MTc4MDU5MTg1M3ww&ixlib=rb-4.1.0&q=85",
  "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzNzl8MHwxfHNlYXJjaHwxfHxwcm9mZXNzaW9uYWwlMjBoZWFkc2hvdCUyMHBvcnRyYWl0fGVufDB8fHx8MTc4MDU5MTg1M3ww&ixlib=rb-4.1.0&q=85",
  "https://images.unsplash.com/photo-1607503873903-c5e95f80d7b9?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzNzl8MHwxfHNlYXJjaHw0fHxwcm9mZXNzaW9uYWwlMjBoZWFkc2hvdCUyMHBvcnRyYWl0fGVufDB8fHx8MTc4MDU5MTg1M3ww&ixlib=rb-4.1.0&q=85",
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#0A0A0B]" data-testid="landing-page">
      {/* NAV */}
      <header className="sticky top-0 z-50 backdrop-blur-xl bg-white/70 border-b border-zinc-200">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2" data-testid="nav-logo">
            <div className="w-7 h-7 bg-[#0A0A0B] text-white flex items-center justify-center font-display font-black text-sm">B</div>
            <span className="font-display font-bold text-lg tracking-tight">Bizleap</span>
          </Link>
          <nav className="hidden md:flex items-center gap-8 text-sm">
            <a href="#features" className="hover:text-[#2563EB]">Features</a>
            <a href="#pricing" className="hover:text-[#2563EB]">Pricing</a>
            <a href="#how" className="hover:text-[#2563EB]">How it works</a>
            <a href="#testimonials" className="hover:text-[#2563EB]">Customers</a>
          </nav>
          <div className="flex items-center gap-3">
            <Link to="/login" className="text-sm hover:underline" data-testid="nav-login">Sign in</Link>
            <Link to="/register" data-testid="nav-cta" className="btn-primary text-sm px-4 py-2 rounded-sm inline-flex items-center gap-1">
              Start free <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="relative grain border-b border-zinc-200">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-16 lg:py-24 grid lg:grid-cols-12 gap-12 items-end">
          <div className="lg:col-span-8 fade-up">
            <div className="overline text-zinc-500 mb-6">001 — Performance Marketing, On Autopilot</div>
            <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl xl:text-8xl font-black tracking-tighter leading-[0.95]">
              Meta ads that<br />
              <span className="text-[#2563EB]">launch themselves</span>.<br />
              Leads that score themselves.
            </h1>
            <p className="mt-8 text-lg max-w-xl text-zinc-600 leading-relaxed">
              Bizleap is the AI-powered marketing automation built for Indian SMBs. Generate ad creatives, launch campaigns to Meta, capture and score leads — without hiring an agency.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <Link to="/register" data-testid="hero-cta" className="btn-primary px-6 py-3 text-sm font-medium inline-flex items-center gap-2 rounded-sm">
                Start free trial <ArrowUpRight className="w-4 h-4" />
              </Link>
              <a href="#how" className="px-6 py-3 text-sm border border-zinc-300 hover:bg-zinc-100 inline-flex items-center gap-2">
                See how it works <ChevronRight className="w-4 h-4" />
              </a>
            </div>
            <div className="mt-12 flex items-center gap-6 text-sm text-zinc-600">
              <div className="flex -space-x-2">
                {AVATARS.map((a) => <img key={a} src={a} alt="" className="w-9 h-9 object-cover border-2 border-white rounded-full" />)}
              </div>
              <div>
                <div className="font-mono text-xs">★★★★★ 4.9 · 850+ brands</div>
                <div className="text-xs text-zinc-500">Trusted by SMBs across 50+ Indian cities</div>
              </div>
            </div>
          </div>
          <div className="lg:col-span-4">
            <div className="relative border border-zinc-200 bg-white">
              <img src={DASHBOARD_ABSTRACT} alt="Dashboard preview" className="w-full h-72 object-cover grayscale-[20%]" />
              <div className="absolute bottom-3 left-3 right-3 bg-white border border-zinc-200 p-3 font-mono text-[11px] flex justify-between">
                <span>CAMPAIGN_LIVE</span>
                <span className="text-[#10B981]">●  CTR 3.4%</span>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-3 border border-zinc-200">
              {[["ROAS", "3.2x"], ["CPL", "₹47"], ["Leads", "1.2k"]].map(([k, v]) => (
                <div key={k} className="p-4 border-r last:border-r-0 border-zinc-200">
                  <div className="overline text-zinc-500">{k}</div>
                  <div className="font-display font-bold text-2xl tracking-tight mt-1">{v}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
        {/* Trust marquee */}
        <div className="border-t border-zinc-200 py-5 overflow-hidden">
          <div className="flex animate-marquee whitespace-nowrap font-mono text-xs text-zinc-500">
            {[...Array(2)].flatMap((_, idx) => ["META MARKETING API", "CLAUDE 4.5 SONNET", "GEMINI NANO BANANA", "WHATSAPP BUSINESS", "STRIPE BILLING", "AI LEAD SCORING", "PUPPETEER SCRAPING"].map((t, i) => (
              <span key={`${idx}-${i}`} className="mx-10">{t} ✦</span>
            )))}
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="border-b border-zinc-200">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-20">
          <div className="grid lg:grid-cols-12 gap-8 mb-12">
            <div className="lg:col-span-4">
              <div className="overline text-zinc-500">002 — Capabilities</div>
              <h2 className="font-display text-4xl lg:text-5xl font-black tracking-tighter mt-4">
                Every step of the ad lifecycle.
              </h2>
            </div>
            <p className="lg:col-span-7 lg:col-start-6 text-lg text-zinc-600 self-end">
              From competitor analysis to live performance dashboards, Bizleap replaces a 5-person marketing team with one button.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 border-t border-l border-zinc-200">
            {[
              { icon: <Sparkles className="w-6 h-6" />, title: "AI Creative Studio", desc: "Claude writes copy. Nano Banana generates images. Three creatives per campaign in <2 minutes." },
              { icon: <Target className="w-6 h-6" />, title: "Competitor Intel", desc: "We scrape Meta Ad Library, analyze patterns, and tell you what works in your category." },
              { icon: <Zap className="w-6 h-6" />, title: "1-Click Launch", desc: "Push campaigns to Meta Marketing API with brand-safe targeting and budget pacing." },
              { icon: <MessageSquareText className="w-6 h-6" />, title: "Lead Scoring AI", desc: "Every new lead is scored Hot/Warm/Cold with reasons — so your team calls the right ones first." },
              { icon: <BarChart3 className="w-6 h-6" />, title: "Real-time Dashboard", desc: "CTR, ROAS, CPL, city breakdowns, creative performance — all in a bento layout you can read at a glance." },
              { icon: <TrendingUp className="w-6 h-6" />, title: "Insta-WhatsApp Alerts", desc: "New lead? Your phone buzzes in seconds. Zero leakage, zero ghosting." },
            ].map((f) => (
              <div key={f.title} className="border-r border-b border-zinc-200 p-8 bg-white hover:bg-zinc-50 transition-colors group">
                <div className="text-[#2563EB] group-hover:text-[#E11D48] transition-colors">{f.icon}</div>
                <h3 className="mt-6 font-display font-bold text-xl tracking-tight">{f.title}</h3>
                <p className="mt-3 text-zinc-600 text-sm leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" className="border-b border-zinc-200 bg-[#0A0A0B] text-white">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-20">
          <div className="overline text-zinc-400">003 — Workflow</div>
          <h2 className="font-display text-4xl lg:text-5xl font-black tracking-tighter mt-4 max-w-2xl">
            Setup in 7 minutes. Launch by lunch.
          </h2>
          <div className="mt-14 grid md:grid-cols-4 gap-8">
            {[
              ["01", "Onboard", "Tell us your brand, audience, goals & references. 4 steps."],
              ["02", "Approve AI", "Review competitor insights, AI ad copy and 3 creative variants."],
              ["03", "Go Live", "Launch on Meta with one tap. Budget, targeting, placements — handled."],
              ["04", "Convert", "Leads land in your CRM, pre-scored. WhatsApp alerts in seconds."],
            ].map(([n, t, d]) => (
              <div key={n} className="border-t border-zinc-700 pt-6">
                <div className="font-mono text-xs text-zinc-500">{n}</div>
                <div className="font-display font-bold text-2xl tracking-tight mt-2">{t}</div>
                <p className="text-sm text-zinc-400 mt-2 leading-relaxed">{d}</p>
              </div>
            ))}
          </div>
          <div className="mt-16 flex flex-wrap gap-4">
            <Link to="/register" className="bg-white text-black px-6 py-3 text-sm font-medium inline-flex items-center gap-2 hover:bg-[#E11D48] hover:text-white transition-colors" data-testid="how-cta">
              Try Bizleap <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className="border-b border-zinc-200">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-20">
          <div className="overline text-zinc-500">004 — Pricing</div>
          <h2 className="font-display text-4xl lg:text-5xl font-black tracking-tighter mt-4 max-w-2xl">
            Pricing built for India. Pay monthly, scale anytime.
          </h2>
          <div className="mt-12 grid md:grid-cols-3 border-t border-l border-zinc-200">
            {[
              { id: "starter", name: "Starter", price: 1999, leads: 100, features: ["1 Brand", "2 Campaigns/mo", "AI Ad Copy", "Lead Scoring", "Email Support"] },
              { id: "standard", name: "Standard", price: 4999, leads: 500, popular: true, features: ["3 Brands", "10 Campaigns/mo", "AI Creatives (Nano Banana)", "Competitor Analysis", "WhatsApp Alerts", "Priority Support"] },
              { id: "growth", name: "Growth", price: 9999, leads: 2000, features: ["Unlimited Brands", "Unlimited Campaigns", "All AI Features", "Dedicated AM", "Custom Reports", "API Access"] },
            ].map((p) => (
              <div key={p.id} className={`border-r border-b border-zinc-200 p-8 ${p.popular ? "bg-[#0A0A0B] text-white" : "bg-white"}`} data-testid={`plan-${p.id}`}>
                <div className="flex items-center justify-between">
                  <div className="font-display font-bold text-2xl tracking-tight">{p.name}</div>
                  {p.popular && <span className="font-mono text-xs bg-[#E11D48] text-white px-2 py-1">POPULAR</span>}
                </div>
                <div className="mt-6 font-display font-black text-5xl tracking-tighter">₹{p.price}<span className="text-base font-normal opacity-60">/mo</span></div>
                <div className={`text-sm mt-2 ${p.popular ? "text-zinc-400" : "text-zinc-500"}`}>Up to {p.leads} leads/month</div>
                <ul className="mt-8 space-y-3 text-sm">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2"><Check className="w-4 h-4 mt-0.5 text-[#10B981]" /> {f}</li>
                  ))}
                </ul>
                <Link to="/register" className={`mt-8 w-full inline-flex items-center justify-center px-6 py-3 text-sm font-medium ${p.popular ? "bg-white text-black hover:bg-[#E11D48] hover:text-white" : "bg-[#0A0A0B] text-white hover:bg-[#2563EB]"} transition-colors`} data-testid={`plan-cta-${p.id}`}>
                  Get {p.name} <ArrowUpRight className="w-4 h-4 ml-2" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section id="testimonials" className="border-b border-zinc-200">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-20 grid md:grid-cols-12 gap-12">
          <div className="md:col-span-5">
            <img src={LOGO_URL_BUSINESS} alt="Indian SMB owner" className="w-full h-96 object-cover" />
          </div>
          <div className="md:col-span-7 self-center">
            <div className="overline text-zinc-500">005 — Customers</div>
            <blockquote className="font-display text-3xl lg:text-4xl font-bold tracking-tight mt-6 leading-tight">
              "We were spending ₹80k/month on an agency. Bizleap delivers <span className="text-[#2563EB]">3x more leads</span> for one-tenth the cost. The AI scoring tells my team exactly who to call."
            </blockquote>
            <div className="mt-8 flex items-center gap-4">
              <img src={AVATARS[1]} alt="" className="w-14 h-14 object-cover" />
              <div>
                <div className="font-bold">Rohan Mehta</div>
                <div className="text-sm text-zinc-500">Founder, Krish Interiors · Mumbai</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-b border-zinc-200">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-20 text-center">
          <h2 className="font-display text-5xl lg:text-7xl font-black tracking-tighter">Ready to grow on autopilot?</h2>
          <p className="mt-6 text-lg text-zinc-600 max-w-xl mx-auto">Join 850+ Indian businesses growing with AI-driven Meta ads.</p>
          <Link to="/register" className="mt-10 inline-flex items-center gap-2 btn-primary px-8 py-4 text-base font-medium" data-testid="footer-cta">
            Start your free trial <ArrowUpRight className="w-5 h-5" />
          </Link>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-[#0A0A0B] text-zinc-400">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-14 grid md:grid-cols-4 gap-8 text-sm">
          <div>
            <div className="flex items-center gap-2 text-white">
              <div className="w-7 h-7 bg-white text-black flex items-center justify-center font-display font-black text-sm">B</div>
              <span className="font-display font-bold text-lg">Bizleap</span>
            </div>
            <p className="mt-4 text-xs">© {new Date().getFullYear()} Bizleap Technologies. Built in Bengaluru.</p>
          </div>
          <div>
            <div className="overline text-zinc-500 mb-3">Product</div>
            <ul className="space-y-2"><li>Features</li><li>Pricing</li><li>Integrations</li></ul>
          </div>
          <div>
            <div className="overline text-zinc-500 mb-3">Company</div>
            <ul className="space-y-2"><li>About</li><li>Careers</li><li>Blog</li></ul>
          </div>
          <div>
            <div className="overline text-zinc-500 mb-3">Legal</div>
            <ul className="space-y-2"><li>Privacy</li><li>Terms</li><li>DPA</li></ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
