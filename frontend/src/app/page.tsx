"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowRight, ArrowUpRight, BookOpen, CalendarDays, Check,
  Compass, GraduationCap, Layers, Search, ShieldCheck, Sparkles,
} from "lucide-react";
import { SiteFooter, SiteHeader, UniversityResourceMark } from "@/components/site";
import { Button, Skeleton } from "@/components/ui";
import { api, fmtDate, type Stats } from "@/lib/api";

const QUESTIONS = [
  { label: "My first semester", question: "Which modules are listed for LM174 in Year 1 Semester 1?" },
  { label: "Understanding QCA", question: "How is QCA calculated at UL?" },
  { label: "Arriving at UL", question: "What do international students need before arriving?" },
];

function KnowledgePulse() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setFailed(false);
    const timer = setTimeout(() => controller.abort(), 15000);
    api<Stats>("/api/stats", { signal: controller.signal })
      .then(data => { if (active) setStats(data); })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => clearTimeout(timer));
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [attempt]);
  return <section aria-labelledby="knowledge-title" className="mx-auto max-w-6xl px-4 pb-14 sm:px-6 sm:pb-20">
    <div className="grid items-start gap-8 border-t border-border pt-8 lg:grid-cols-[1fr_1.7fr]">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald">The collection behind the answers</p>
        <h2 id="knowledge-title" className="mt-3 font-display text-2xl tracking-tight sm:text-3xl">Open sources.<br />Visible limits.</h2>
        <Link href="/knowledge-health" className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-emerald">See coverage & gaps <ArrowUpRight className="h-4 w-4" /></Link>
      </div>
      {failed ? <div role="status" className="rounded-2xl border border-border bg-surface p-5 text-sm text-muted"><p>Live collection details are taking a little longer. Course browsing and your semester plan are still available.</p><Button variant="ghost" size="sm" className="mt-3" onClick={() => setAttempt(n => n + 1)}>Try again</Button></div> : !stats ? <div aria-label="Loading collection details" className="grid grid-cols-2 gap-3">{[1,2,3,4].map(n => <Skeleton key={n} className="h-20" />)}</div> : <div>
        <dl className="grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-3">
          {[{ label: "Indexed sources", value: stats.documents.toLocaleString() }, { label: "Searchable passages", value: stats.chunks.toLocaleString() }, { label: "PDF pages processed", value: stats.pdf_pages.toLocaleString() }].map(item => <div key={item.label} className="min-w-0"><dd className="font-display text-3xl tracking-tight sm:text-4xl">{item.value}</dd><dt className="mt-2 text-xs text-muted">{item.label}</dt></div>)}
        </dl>
        <p className="mt-6 text-xs leading-relaxed text-muted">Last synchronised {fmtDate(stats.last_synced)}. Collection size does not mean every programme, module or student question is covered.</p>
      </div>}
    </div>
  </section>;
}

function PathPreview() {
  return <div className="relative min-w-0 rounded-[1.7rem] border border-[#295341] bg-[#123b2b] p-5 text-[#f4f4e8] shadow-[0_28px_70px_-35px_rgba(11,51,34,0.65)] sm:p-7">
    <svg viewBox="0 0 450 470" fill="none" className="pointer-events-none absolute inset-0 h-full w-full overflow-hidden rounded-[inherit]" aria-hidden="true">
      <path d="M-30 130C60 10 110 190 190 110S320 80 350 10M-30 160C60 40 110 220 190 140S320 110 380 10M-40 370C100 250 140 470 280 340S390 280 490 210M-40 400C100 280 140 500 280 370S390 310 490 240" stroke="#b6d7bd" strokeOpacity=".10" />
      <circle cx="390" cy="74" r="81" stroke="#b6d7bd" strokeOpacity=".13" /><circle cx="390" cy="74" r="60" stroke="#b6d7bd" strokeOpacity=".13" /><path d="M390 0V150M315 74H465" stroke="#b6d7bd" strokeOpacity=".12" />
    </svg>
    <div className="relative">
      <div className="flex items-center justify-between gap-3 border-b border-white/15 pb-5"><span className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.18em] text-[#c2d7cb]"><span className="h-1.5 w-1.5 rounded-full bg-[#dbe9a6]" /> A glimpse inside</span><Compass className="h-5 w-5 text-[#dbe9a6]" /></div>
      <p className="mt-6 text-xs text-[#b8cec1]">Less searching. More direction.</p>
      <p className="mt-2 max-w-[15rem] font-display text-[2rem] leading-[1.12] tracking-tight sm:text-[2.4rem]">Start where<br />you are.</p>
      <div className="mt-7 space-y-3">
        <Link href="/courses" className="group flex min-h-20 items-center gap-3 rounded-2xl border border-white/15 bg-white/[0.06] p-4 transition hover:border-[#dbe9a6]/60 hover:bg-white/10"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#dbe9a6] text-[#183a2b]"><GraduationCap className="h-5 w-5" /></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Find your programme</span><span className="mt-1 block text-xs text-[#b8cec1]">Explore. Shortlist. Compare.</span></span><ArrowUpRight className="h-4 w-4 shrink-0 text-[#dbe9a6] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></Link>
        <Link href="/my-semester" className="group ml-3 flex min-h-20 items-center gap-3 rounded-2xl border border-[#dbe9a6]/30 bg-[#e6edcf] p-4 text-[#193a2b] sm:ml-6"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#193a2b]/10"><CalendarDays className="h-5 w-5" /></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Make a semester plan</span><span className="mt-1 block text-xs text-[#48604e]">Your modules. Your next step.</span></span><ArrowUpRight className="h-4 w-4 shrink-0 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></Link>
        <Link href="/chat" className="group flex min-h-20 items-center gap-3 rounded-2xl border border-white/15 bg-white/[0.06] p-4 transition hover:border-[#dbe9a6]/60 hover:bg-white/10"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 text-[#dbe9a6]"><Sparkles className="h-5 w-5" /></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Ask. Then check the source.</span><span className="mt-1 block text-xs text-[#b8cec1]">Official resources, made easier to explore.</span></span><ArrowUpRight className="h-4 w-4 shrink-0 text-[#dbe9a6] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></Link>
      </div>
      <div className="mt-5 flex items-center gap-2 text-[10px] text-[#b8cec1]"><span className="h-px flex-1 bg-white/15" /><span>YOUR OWN WAY THROUGH UL</span><span className="h-px flex-1 bg-white/15" /></div>
    </div>
  </div>;
}

export default function Landing() {
  const router = useRouter();
  const [question, setQuestion] = useState("");
  function ask(value: string) { const text = value.trim(); if (text) router.push(`/chat?q=${encodeURIComponent(text)}`); }
  return <><SiteHeader /><main id="main">
    <section className="relative isolate overflow-hidden border-b border-border/70">
      <div className="pointer-events-none absolute -right-36 -top-32 -z-10 h-[650px] w-[650px] rounded-full border border-emerald/10" aria-hidden="true" /><div className="pointer-events-none absolute -right-16 -top-12 -z-10 h-[490px] w-[490px] rounded-full border border-emerald/10" aria-hidden="true" />
      <div className="mx-auto grid max-w-6xl min-w-0 items-center gap-10 px-4 py-10 sm:px-6 sm:py-16 lg:grid-cols-[1.15fr_1fr] lg:gap-14 lg:py-20">
        <div className="min-w-0">
          <p className="flex items-center gap-2.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald"><span className="h-px w-7 bg-emerald" /> Your university field guide</p>
          <h1 className="mt-6 font-display text-[clamp(2.8rem,6vw,5.25rem)] font-medium leading-[1.03] tracking-[-0.045em]">A clearer path<br />through <span className="relative inline-block text-forest dark:text-emerald">UL.<svg viewBox="0 0 130 13" fill="none" className="absolute -bottom-2 left-0 h-3 w-full" aria-hidden="true"><path d="M2 9C33 2 82 2 128 8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity=".55" /></svg></span></h1>
          <p className="mt-7 max-w-[29rem] text-base leading-relaxed text-muted sm:text-lg">Find your course. Make a semester plan. Get to the answer—with University of Limerick sources you can check.</p>
          <form onSubmit={e => { e.preventDefault(); ask(question); }} role="search" className="mt-8 rounded-2xl border border-border bg-surface p-2 shadow-[0_12px_35px_-20px_rgba(17,61,40,0.3)] focus-within:border-emerald focus-within:ring-2 focus-within:ring-emerald/10">
            <label htmlFor="hero-question" className="sr-only">Ask a question about UL</label>
            <div className="flex min-w-0 items-center gap-2"><Search className="ml-2 hidden h-5 w-5 shrink-0 text-emerald min-[360px]:block" aria-hidden="true" /><input id="hero-question" value={question} onChange={e => setQuestion(e.target.value)} placeholder="What would you like to know?" className="h-12 min-w-0 flex-1 bg-transparent px-2 text-base outline-none placeholder:text-muted" maxLength={2000} autoComplete="off" /><Button type="submit" disabled={!question.trim()} aria-label="Ask UL Navigator AI" className="h-12 w-12 shrink-0 rounded-xl px-0"><ArrowRight className="h-5 w-5" /></Button></div>
          </form>
          <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1"><span className="mr-1 text-[10px] font-medium uppercase tracking-wider text-muted">Try</span>{QUESTIONS.map(item => <button key={item.label} onClick={() => ask(item.question)} className="min-h-11 rounded-lg px-1.5 text-xs text-muted underline decoration-border underline-offset-4 transition hover:text-emerald hover:decoration-emerald">{item.label}</button>)}</div>
          <div className="mt-6 flex items-center gap-3 border-t border-border pt-5"><UniversityResourceMark compact /><p className="max-w-[15rem] text-[11px] leading-relaxed text-muted">Built around official UL resources.<br /><span className="text-foreground">An independent service, not affiliated with UL.</span></p></div>
        </div>
        <PathPreview />
      </div>
    </section>

    <section aria-labelledby="paths-title" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald">A useful place to begin</p><h2 id="paths-title" className="mt-3 font-display text-3xl tracking-tight sm:text-4xl">What’s your next move?</h2></div><Link href="/tools" className="inline-flex min-h-11 items-center gap-2 text-sm text-muted hover:text-emerald">All student tools <ArrowUpRight className="h-4 w-4" /></Link></div>
      <div className="grid gap-4 md:grid-cols-3">
        <Link href="/courses" className="group flex min-w-0 flex-col rounded-[1.5rem] border border-border bg-surface p-6 transition hover:border-emerald/50 hover:shadow-lg sm:p-7"><div className="flex items-start justify-between"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-soft text-forest dark:text-emerald"><GraduationCap className="h-6 w-6" /></span><span className="font-mono text-[10px] text-muted">01 / EXPLORE</span></div><h3 className="mt-7 font-display text-2xl">Find what fits.</h3><p className="mb-6 mt-3 flex-1 text-sm leading-relaxed text-muted">Explore programmes, keep a shortlist and compare the details that matter to you.</p><span className="flex min-h-11 items-center justify-between border-t border-border pt-4 text-sm font-semibold">Explore courses <ArrowRight className="h-4 w-4 text-emerald transition group-hover:translate-x-1" /></span></Link>
        <Link href="/my-semester" className="group flex min-w-0 flex-col rounded-[1.5rem] border border-[#ced9ac] bg-[#edf0de] p-6 text-[#1c3829] transition hover:border-[#7b9b61] hover:shadow-lg sm:p-7 dark:border-[#526047] dark:bg-[#283629] dark:text-[#eff3e5]"><div className="flex items-start justify-between"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#dce4bc] text-[#29442d] dark:bg-[#dce4bc]"><CalendarDays className="h-6 w-6" /></span><span className="font-mono text-[10px] text-[#586547] dark:text-[#c2cbb7]">02 / MAKE IT YOURS</span></div><h3 className="mt-7 font-display text-2xl">A plan. Less overwhelm.</h3><p className="mb-6 mt-3 flex-1 text-sm leading-relaxed text-[#536147] dark:text-[#c2cbb7]">Your modules, study progress and next deadlines. Saved on your browser, without AI credits.</p><span className="flex min-h-11 items-center justify-between border-t border-[#bcc9a4] pt-4 text-sm font-semibold dark:border-[#526047]">Open my semester <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" /></span></Link>
        <Link href="/exams" className="group flex min-w-0 flex-col rounded-[1.5rem] border border-border bg-surface p-6 transition hover:border-emerald/50 hover:shadow-lg sm:p-7"><div className="flex items-start justify-between"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-surface-2 text-emerald"><Layers className="h-6 w-6" /></span><span className="font-mono text-[10px] text-muted">03 / GET PREPARED</span></div><h3 className="mt-7 font-display text-2xl">Know when. Know where.</h3><p className="mb-6 mt-3 flex-1 text-sm leading-relaxed text-muted">Look up a module’s published exam timetable, with its session, venue and official source.</p><span className="flex min-h-11 items-center justify-between border-t border-border pt-4 text-sm font-semibold">Check an exam <ArrowRight className="h-4 w-4 text-emerald transition group-hover:translate-x-1" /></span></Link>
      </div>
      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-1 border-b border-border pb-6">{[{ href:"/curricula",label:"Semester maps",icon:BookOpen },{ href:"/grade-planner",label:"Grade target planner",icon:GraduationCap },{ href:"/tools#checklist",label:"Arrival checklist",icon:Check }].map(({href,label,icon:Icon}) => <Link key={href} href={href} className="inline-flex min-h-11 items-center gap-2 text-xs text-muted hover:text-emerald"><Icon className="h-3.5 w-3.5" />{label}<ArrowUpRight className="h-3 w-3" /></Link>)}</div>
    </section>

    <section id="how-it-works" aria-labelledby="trust-title" className="mx-auto max-w-6xl scroll-mt-24 px-4 pb-14 sm:px-6 sm:pb-20">
      <div className="grid min-w-0 gap-8 rounded-[1.75rem] border border-border bg-surface px-6 py-8 sm:p-10 lg:grid-cols-[1fr_1.2fr] lg:gap-14">
        <div><span className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald"><ShieldCheck className="h-4 w-4" /> Confidence starts with evidence</span><h2 id="trust-title" className="mt-4 font-display text-3xl leading-tight tracking-tight sm:text-4xl">Good answers<br />leave a trail.</h2><p className="mt-4 max-w-md text-sm leading-relaxed text-muted">University details change. Follow the evidence, check the year and confirm important decisions with UL.</p><Link href="/explorer" className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-emerald">Browse the sources <ArrowUpRight className="h-4 w-4" /></Link></div>
        <ol className="space-y-5">{[{ title:"Ask in your own words.",body:"Start with your question. Add a programme, module or year when it helps narrow things down." },{ title:"Follow the source.",body:"Answers link to the public UL pages and documents behind them, with collection details where available." },{ title:"See what’s still missing.",body:"Missing evidence and collection gaps are shown openly. Check with the relevant UL office before acting." }].map((step,i) => <li key={step.title} className="flex gap-4"><span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-border font-mono text-xs text-emerald">0{i+1}</span><div className="min-w-0"><h3 className="text-sm font-semibold">{step.title}</h3><p className="mt-1.5 text-sm leading-relaxed text-muted">{step.body}</p></div></li>)}</ol>
      </div>
    </section>
    <KnowledgePulse />
    <section className="border-t border-border bg-emerald-soft"><div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-10 sm:flex-row sm:items-center sm:px-6"><div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald">One question is a good start</p><h2 className="mt-3 font-display text-2xl sm:text-3xl">Where do you want to go next?</h2></div><Button asChild size="lg" className="min-h-12"><Link href="/chat">Let’s work it out <ArrowRight className="h-4 w-4" /></Link></Button></div></section>
  </main><SiteFooter /></>;
}
