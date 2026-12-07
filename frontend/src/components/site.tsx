"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { ArrowDownLeft, ArrowUpRight, BookOpen, CalendarDays, Compass, GraduationCap, Menu, MessageCircle, Moon, Sparkles, Sun, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./ui";

export const DISCLAIMER = "UL Navigator AI is an independent information service and is not an official University of Limerick service.";

export function UniversityResourceMark({ compact = false, header = false }: { compact?: boolean; header?: boolean }) {
  return <a href="https://www.ul.ie/" target="_blank" rel="noreferrer" aria-label="University of Limerick — official website" title="Official UL website · UL Navigator AI is an independent service" className={cn("inline-flex max-w-full shrink-0 items-center gap-3 rounded-xl border border-border bg-white", header ? "px-2 py-1" : "px-3 py-2", compact ? "" : "text-left")}>
    {/* Preserve the official site's logo paths and original proportions. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src="/ul-logo.svg" width="148" height="68" alt="University of Limerick" className={header ? "h-7 w-auto" : compact ? "h-10 w-auto" : "h-12 w-auto sm:h-14"} />
    {!compact && !header && <span className="min-w-0 border-l border-[#005C46]/15 pl-3 text-[10px] leading-relaxed text-[#005C46] sm:text-[11px]">Official UL resources<br /><span className="font-semibold">Independent information service</span></span>}
  </a>;
}

export function Logo({ className }: { className?: string }) {
  return <span className={cn("inline-flex min-w-0 items-center gap-2.5", className)}>
    <span className="brand-compass grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-forest text-white"><svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" aria-hidden="true"><circle cx="16" cy="16" r="11" stroke="currentColor" strokeOpacity=".3" /><path d="m21.5 8.5-3 10-8 5 3-10 8-5Z" fill="currentColor" /><path d="m16 16 5.5-7.5-3 10L16 16Z" fill="var(--accent)" /><circle cx="16" cy="16" r="1.5" fill="var(--forest)" /></svg></span>
    <span className="font-display text-[1.05rem] font-semibold tracking-tight sm:text-[1.15rem]">UL Navigator <span className="text-emerald">AI</span></span>
  </span>;
}

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dark = mounted && resolvedTheme === "dark";
  return <Button variant="ghost" size="icon" aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} onClick={() => setTheme(dark ? "light" : "dark")} className="rounded-full">{dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</Button>;
}

const NAV = [
  { href: "/chat", label: "Ask AI", icon: MessageCircle, detail: "Start with a question" },
  { href: "/courses", label: "Courses", icon: GraduationCap, detail: "Find your direction" },
  { href: "/my-semester", label: "My semester", icon: Compass, detail: "Make a personal plan" },
  { href: "/exams", label: "Exams", icon: CalendarDays, detail: "Check published details" },
  { href: "/tools", label: "Tools", icon: Sparkles, detail: "A little practical help" },
  { href: "/explorer", label: "Sources", icon: BookOpen, detail: "Follow the evidence" },
];

export function SiteHeader() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); document.getElementById("navigation-toggle")?.focus(); } };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);
  return <header className="site-header sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur-xl">
    <a href="#main" className="sr-only z-50 focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">Skip to content</a>
    <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-7 lg:px-8">
      <Link href="/" aria-label="UL Navigator AI home" className="shrink-0"><Logo /></Link>
      <nav className="hidden items-center gap-0.5 xl:flex" aria-label="Main">{NAV.map(n => <Link key={n.href} href={n.href} aria-current={path === n.href ? "page" : undefined} className={cn("rounded-full px-3.5 py-2.5 text-[13px] transition-colors hover:bg-surface-2 hover:text-foreground", path === n.href ? "bg-emerald-soft font-semibold text-forest dark:text-emerald" : "text-muted")}>{n.label}</Link>)}</nav>
      <div className="flex shrink-0 items-center gap-1 sm:gap-2"><ThemeToggle /><Button asChild size="sm" className="hidden rounded-full px-5 sm:inline-flex"><Link href="/chat">Ask a question <ArrowUpRight className="h-3.5 w-3.5" /></Link></Button><Button variant="outline" size="icon" className="rounded-full xl:hidden" id="navigation-toggle" aria-label={open ? "Close menu" : "Open menu"} aria-controls="mobile-navigation" aria-expanded={open} onClick={() => setOpen(v => !v)}>{open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}</Button></div>
    </div>
    {open && <nav id="mobile-navigation" className="max-h-[calc(100dvh-72px)] overflow-y-auto border-t border-border bg-background px-4 pb-5 pt-4 xl:hidden" aria-label="Mobile"><p className="mb-3 text-[10px] font-semibold uppercase tracking-[.2em] text-muted">Find your next step</p><div className="grid grid-cols-2 gap-2">{NAV.map(n => <Link key={n.href} href={n.href} aria-current={path === n.href ? "page" : undefined} className={cn("flex min-w-0 items-start gap-3 rounded-2xl border p-3.5", path === n.href ? "border-emerald/30 bg-emerald-soft" : "border-border bg-surface hover:border-emerald/40")}><n.icon className="mt-0.5 h-4 w-4 shrink-0 text-emerald" /><span className="min-w-0"><span className="block text-sm font-medium">{n.label}</span><span className="mt-1 block text-[11px] leading-relaxed text-muted">{n.detail}</span></span></Link>)}</div></nav>}
  </header>;
}

const FOOTER_GROUPS = [
  { title:"Find your path", links:[["Courses","/courses"],["Programme modules","/curricula"],["Ask AI","/chat"]] },
  { title:"Make a plan", links:[["My semester","/my-semester"],["Grade planner","/grade-planner"],["Exam lookup","/exams"],["Student tools","/tools"]] },
  { title:"Look closer", links:[["Official sources","/explorer"],["Coverage & gaps","/knowledge-health"],["About","/about"],["Privacy","/privacy"]] },
];
export function SiteFooter() {
  return <footer className="mt-12 border-t border-border bg-surface/50">
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-7 sm:py-14 lg:px-8">
      <div className="mb-10 flex flex-wrap items-center justify-between gap-5 border-b border-border pb-8"><p className="flex items-center gap-3 font-display text-3xl tracking-tight sm:text-4xl"><ArrowDownLeft className="h-7 w-7 text-emerald" /> Find your bearings.</p><Link href="/chat" className="inline-flex min-h-11 items-center gap-5 text-sm font-medium text-forest dark:text-emerald">One question is a good start <ArrowUpRight className="h-4 w-4" /></Link></div>
      <div className="grid gap-8 lg:grid-cols-[1.4fr_2fr]"><div className="max-w-sm"><Logo /><p className="mt-4 text-sm leading-relaxed text-muted">A clearer path through courses, modules and student life at the University of Limerick.</p><p className="mt-4 text-xs leading-relaxed text-muted">{DISCLAIMER}</p></div><div className="grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-3">{FOOTER_GROUPS.map(g => <div key={g.title}><p className="text-[10px] font-semibold uppercase tracking-[.18em] text-muted">{g.title}</p><ul className="mt-3 space-y-0.5">{g.links.map(([text,href]) => <li key={href}><Link href={href} className="inline-flex min-h-10 items-center text-sm hover:text-emerald">{text}</Link></li>)}</ul></div>)}</div></div>
      <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5 text-[11px] leading-relaxed text-muted"><p>Public sources. Clearer choices. Always verify important decisions with UL.</p><a href="https://www.ul.ie/" target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-2">Visit the official UL website <ArrowUpRight className="h-3 w-3" /></a></div>
    </div>
  </footer>;
}
