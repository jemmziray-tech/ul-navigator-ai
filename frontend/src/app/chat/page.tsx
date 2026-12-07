"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle, ArrowUp, ArrowUpRight, BookOpen, CalendarDays, Check, Copy, GraduationCap, Loader2, MessageSquarePlus, PanelLeftClose, PanelLeftOpen, ShieldCheck,
  RefreshCw, SlidersHorizontal, Square, ThumbsDown, ThumbsUp, Trash2, X,
} from "lucide-react";
import { Logo, ThemeToggle, DISCLAIMER, UniversityResourceMark } from "@/components/site";
import { Badge, Button, ErrorBanner, Select, Tip } from "@/components/ui";
import { Markdown } from "@/components/chat/markdown";
import { CitationCard, SourcePreview } from "@/components/chat/citations";
import { api, CATEGORY_LABELS, getClientId, streamChat, type ChatResult, type Citation } from "@/lib/api";
import { ProgressiveReply } from "@/lib/progressive-reply";
import { cn } from "@/lib/utils";

type Msg = {
  key: string;
  role: "user" | "assistant";
  content: string;
  id?: string | null;
  citations?: Citation[];
  sources?: Citation[];
  followUps?: string[];
  mode?: ChatResult["mode"];
  flags?: string[];
  highStakes?: boolean;
  streaming?: boolean;
  stage?: string;
  error?: string;
  rating?: 1 | -1;
};
type ConvSummary = { id: string; title: string; updated_at: string };

const STAGES: Record<string, string> = {
  classifying: "Understanding your question…",
  retrieving: "Searching official UL sources…",
  generating: "Writing a grounded answer…",
};

const STARTERS = [
  { label: "Find your modules", question: "Which modules are listed for LM174 in Year 1 Semester 1?", icon: BookOpen, detail: "Your programme, semester by semester" },
  { label: "Check an exam", question: "When is the exam for CS4141?", icon: CalendarDays, detail: "Published dates, times and venues" },
  { label: "Understand your QCA", question: "What QCA do I need for first class honours?", icon: GraduationCap, detail: "Make sense of grades and targets" },
  { label: "Settle into student life", question: "What should international students check before arriving at UL?", icon: ShieldCheck, detail: "A clearer start at university" },
];

const uid = () => Math.random().toString(36).slice(2);

function ChatWorkspace() {
  const reducedMotion = useReducedMotion();
  const params = useSearchParams();
  const router = useRouter();
  const [clientId, setClientId] = useState("");
  const [convs, setConvs] = useState<ConvSummary[]>([]);
  const [convId, setConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [sidebar, setSidebar] = useState(true);
  const [mobileSidebar, setMobileSidebar] = useState(false);
  const [preview, setPreview] = useState<Citation | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [category, setCategory] = useState("");
  const [year, setYear] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const followBottom = useRef(true);
  const bottomRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const autoSent = useRef(false);
  const drawerRef = useRef<HTMLElement>(null);
  const historyToggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!mobileSidebar) return;
    const drawer = drawerRef.current;
    const focusable = () => Array.from(drawer?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex="0"]') || []);
    focusable()[0]?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); setMobileSidebar(false); }
      if (event.key !== "Tab") return;
      const items = focusable(); const first = items[0]; const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); historyToggle.current?.focus(); };
  }, [mobileSidebar]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px)");
    const closeOnDesktop = () => { if (desktop.matches) setMobileSidebar(false); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  const [years, setYears] = useState<string[]>([]);
  useEffect(() => setClientId(getClientId()), []);
  useEffect(() => {
    api<{ years: string[] }>("/api/sources?size=1").then((r) => setYears(r.years)).catch(() => {});
  }, []);

  const refreshConvs = useCallback(async () => {
    if (!clientId) return;
    try {
      setConvs(await api<ConvSummary[]>(`/api/conversations?client_id=${clientId}`));
      setLoadErr(null);
    } catch {
      setLoadErr("Couldn't load your chat history. Please check your connection and try again.");
    }
  }, [clientId]);

  useEffect(() => { refreshConvs(); }, [refreshConvs]);

  useEffect(() => {
    if (followBottom.current) bottomRef.current?.scrollIntoView({ behavior: "auto", block: "end" });
  }, [messages]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const loadConversation = useCallback(async (id: string) => {
    if (!clientId) return;
    abortRef.current?.abort();
    try {
      const c = await api<{ id: string; messages: { id: string; role: "user" | "assistant"; content: string; citations: Citation[]; meta: Record<string, unknown> }[] }>(
        `/api/conversations/${id}?client_id=${clientId}`,
      );
      setConvId(c.id);
      setMessages(
        c.messages.map((m) => ({
          key: m.id, id: m.id, role: m.role, content: m.content, citations: m.citations || [],
          followUps: (m.meta?.follow_ups as string[]) || [], mode: m.meta?.mode as ChatResult["mode"],
          flags: (m.meta?.flags as string[]) || [],
        })),
      );
      setMobileSidebar(false);
    } catch {
      setLoadErr("That conversation could not be loaded.");
    }
  }, [clientId]);

  const newChat = () => {
    abortRef.current?.abort();
    setConvId(null);
    setMessages([]);
    setMobileSidebar(false);
    router.replace("/chat");
    taRef.current?.focus();
  };

  const send = useCallback(
    async (text: string, opts: { regenerate?: boolean } = {}) => {
      const question = text.trim();
      if (!question || busy || !clientId) return;
      followBottom.current = true;
      setBusy(true);
      setInput("");
      const aKey = uid();
      setMessages((prev) => {
        let base = prev;
        if (opts.regenerate) {
          base = prev[prev.length - 1]?.role === "assistant" ? prev.slice(0, -1) : prev;
        } else {
          base = [...prev, { key: uid(), role: "user", content: question }];
        }
        return [...base, { key: aKey, role: "assistant", content: "", streaming: true, stage: "classifying" }];
      });
      const patch = (p: Partial<Msg> | ((m: Msg) => Partial<Msg>)) =>
        setMessages((prev) => prev.map((m) => (m.key === aKey ? { ...m, ...(typeof p === "function" ? p(m) : p) } : m)));
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      let receivedDone = false;
      let receivedError = false;
      let drain = Promise.resolve();
      const reveal = new ProgressiveReply(content => patch({ content, stage: "generating" }), 32,
        window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      const cancelReveal = () => reveal.cancel();
      ctrl.signal.addEventListener("abort", cancelReveal, { once: true });
      try {
        await streamChat(
          {
            question, client_id: clientId, conversation_id: convId, regenerate: opts.regenerate,
            filters: { categories: category ? [category] : null, academic_year: year || null },
          },
          {
            onMeta: (d) => { if (d.conversation_id) setConvId(d.conversation_id); },
            onStatus: (d) => patch({ stage: d.stage }),
            onSources: (s) => patch({ sources: s, citations: s }),
            onToken: (t) => reveal.append(t),
            onReset: () => reveal.reset(),
            onDone: (r) => {
              receivedDone = true;
              drain = reveal.finish(r.answer);
              patch({ citations: r.citations, sources: r.sources, followUps: r.follow_ups,
                mode: r.mode, flags: r.flags, highStakes: r.high_stakes, id: r.message_id, streaming: true,
              });
              if (r.conversation_id) setConvId(r.conversation_id);
            },
            onError: (msg) => { receivedError = true; reveal.cancel(); patch({ error: msg, streaming: false }); },
          },
          ctrl.signal,
        );
        await drain;
        if (ctrl.signal.aborted) throw new DOMException("Stopped", "AbortError");
        if (!receivedDone && !receivedError) throw new Error("The answer stream ended before verification");
      } catch (e) {
        if ((e as Error).name === "AbortError") patch((m) => ({ streaming: false, content: m.content ? `${m.content}\n\n_Stopped._` : "_Stopped._" }));
        else patch({ streaming: false, error: "Couldn't reach the UL Navigator API. Please check your connection and try again." });
      } finally {
        reveal.cancel();
        ctrl.signal.removeEventListener("abort", cancelReveal);
        patch((m) => (m.streaming ? { streaming: false } : {}));
        setBusy(false);
        abortRef.current = null;
        refreshConvs();
      }
    },
    [busy, clientId, convId, category, year, refreshConvs],
  );

  // landing page hand-off (?q=...) and deep links (?c=...)
  useEffect(() => {
    if (!clientId || autoSent.current) return;
    const q = params.get("q");
    const c = params.get("c");
    if (c) { autoSent.current = true; loadConversation(c); }
    else if (q) { autoSent.current = true; send(q); }
  }, [clientId, params, send, loadConversation]);

  const stop = () => abortRef.current?.abort();

  const rate = async (m: Msg, rating: 1 | -1) => {
    if (!m.id || m.rating) return;
    setMessages((prev) => prev.map((x) => (x.key === m.key ? { ...x, rating } : x)));
    try { await api("/api/feedback", { method: "POST", body: JSON.stringify({ message_id: m.id, rating }) }); } catch { /* non-critical */ }
  };

  const copy = async (m: Msg) => {
    const plain = m.content.replace(/\[S\d+\]/g, "");
    const refs = (m.citations || []).map((c) => `[${c.id}] ${c.title} — ${c.url}`).join("\n");
    await navigator.clipboard.writeText(refs ? `${plain}\n\nSources:\n${refs}` : plain);
    setCopied(m.key);
    setTimeout(() => setCopied(null), 1500);
  };

  const removeConv = async (id: string) => {
    try {
      await api(`/api/conversations/${id}?client_id=${clientId}`, { method: "DELETE" });
      if (id === convId) newChat();
      refreshConvs();
    } catch { setLoadErr("Couldn't delete that conversation."); }
  };

  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
  const lastUser = [...messages].reverse().find((m) => m.role === "user");

  const Sidebar = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-[72px] shrink-0 items-center justify-between gap-2 px-4">
        <Link href="/" aria-label="Home"><Logo /></Link>
        <Button variant="ghost" size="icon" className="hidden md:inline-flex" aria-label="Collapse sidebar" onClick={() => setSidebar(false)}>
          <PanelLeftClose className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" className="md:hidden" aria-label="Close sidebar" onClick={() => setMobileSidebar(false)}>
          <X className="h-4 w-4" />
        </Button>
      </div>
      <div className="px-3">
        <Button className="h-11 w-full rounded-2xl" onClick={newChat}><MessageSquarePlus className="h-4 w-4" /> New conversation</Button>
      </div>
      <nav className="mt-6 min-h-0 flex-1 overflow-y-auto px-3 scrollbar-thin" aria-label="Conversation history">
        <p className="px-2 pb-2 text-[11px] font-medium uppercase tracking-wider text-muted">History</p>
        {convs.length === 0 ? (
          <p className="px-2 text-sm text-muted">A little room for your questions. Your conversations will appear here.</p>
        ) : (
          <ul className="space-y-0.5">
            {convs.map((c) => (
              <li key={c.id} className="group relative">
                <button
                  onClick={() => loadConversation(c.id)}
                  className={cn("min-h-11 w-full truncate rounded-xl px-3 py-3 pr-11 text-left text-sm hover:bg-surface-2", c.id === convId && "bg-surface-2 font-medium")}
                  aria-current={c.id === convId ? "page" : undefined}
                >
                  {c.title}
                </button>
                <button
                  onClick={() => removeConv(c.id)}
                  className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-surface hover:text-danger focus:opacity-100 md:opacity-0 md:group-hover:opacity-100"
                  aria-label={`Delete conversation ${c.title}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </nav>
      <div className="space-y-3 border-t border-border p-4 text-[11px] leading-relaxed text-muted">
        <Link href="/my-semester" className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 text-sm font-medium text-foreground"><span className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-emerald" /> My semester</span><ArrowUpRight className="h-4 w-4 text-muted" /></Link><UniversityResourceMark compact /><p>{DISCLAIMER}</p><Link href="/privacy" className="inline-block underline underline-offset-2">Privacy &amp; your conversations</Link></div>
    </div>
  );

  return (
    <div className="flex h-dvh min-h-0 overflow-hidden bg-background">
      {/* desktop sidebar */}
      <AnimatePresence initial={false}>
        {sidebar && (
          <motion.aside
            initial={reducedMotion ? false : { width: 0, opacity: 0 }}
            animate={{ width: 280, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
            className="hidden shrink-0 overflow-hidden border-r border-border bg-surface md:block"
          >
            <div className="h-full w-[280px]">{Sidebar}</div>
          </motion.aside>
        )}
      </AnimatePresence>
      {/* mobile drawer */}
      <AnimatePresence>
        {mobileSidebar && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-black/40 md:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileSidebar(false)} />
            <motion.aside
              ref={drawerRef}
              role="dialog" aria-modal="true" aria-label="Conversation history and navigation"
              className="fixed inset-y-0 left-0 z-50 w-[88vw] max-w-[320px] border-r border-border bg-surface pb-[env(safe-area-inset-bottom)] shadow-2xl md:hidden"
              initial={reducedMotion ? false : { x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ type: "spring", damping: 30, stiffness: 300, duration: reducedMotion ? 0 : undefined }}
            >
              {Sidebar}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex min-h-[72px] shrink-0 items-center justify-between gap-2 border-b border-border/70 bg-surface/60 px-3 sm:px-5">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {!sidebar && (
              <Button variant="ghost" size="icon" className="hidden md:inline-flex" aria-label="Expand sidebar" onClick={() => setSidebar(true)}>
                <PanelLeftOpen className="h-4 w-4" />
              </Button>
            )}
            <Button ref={historyToggle} variant="ghost" size="icon" className="shrink-0 md:hidden" aria-label="Open conversation history" aria-expanded={mobileSidebar} onClick={() => setMobileSidebar(true)}>
              <PanelLeftOpen className="h-4 w-4" />
            </Button>
            <UniversityResourceMark header />
            <span className="hidden min-w-0 truncate text-sm font-medium min-[480px]:inline">{convs.find((c) => c.id === convId)?.title || "New conversation"}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button asChild variant="ghost" size="icon" className="sm:hidden"><Link href="/my-semester" aria-label="My semester"><CalendarDays className="h-4 w-4" /></Link></Button>
            <Button asChild variant="ghost" size="sm" className="hidden lg:inline-flex"><Link href="/my-semester">My semester</Link></Button>
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex"><Link href="/exams">Exams</Link></Button>
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex"><Link href="/courses">Courses</Link></Button>
            <Button asChild variant="ghost" size="sm" className="hidden lg:inline-flex"><Link href="/explorer">Sources</Link></Button>
            <Button asChild variant="ghost" size="sm" className="hidden lg:inline-flex"><Link href="/tools">Tools</Link></Button>
            <ThemeToggle />
          </div>
        </header>

        <p className="sr-only" role="status">{busy ? "Writing your answer. Use Stop to pause." : "Ready for your question."}</p>
        <main id="main" className="min-h-0 flex-1 overscroll-contain overflow-y-auto scrollbar-thin" onScroll={e => { const el = e.currentTarget; followBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 100; }}>
          <div className="mx-auto w-full min-w-0 max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
            {loadErr ? <div className="mb-4"><ErrorBanner message={loadErr} onRetry={refreshConvs} /></div> : null}
            {messages.length === 0 ? (
              <motion.div initial={reducedMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="py-4 sm:py-[5vh]">
                <div className="mb-6 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">
                  <span className="grid h-9 w-9 place-items-center rounded-full border border-emerald/30 text-emerald" aria-hidden><svg viewBox="0 0 32 32" className="h-6 w-6"><circle cx="16" cy="16" r="11" fill="none" stroke="currentColor" strokeWidth="0.7" /><path d="M16 5l3.4 11L16 27l-3.4-11L16 5Z" fill="currentColor" /></svg></span>
                  Your university field guide
                </div>
                <h1 className="font-display text-[clamp(2rem,4vw,3.5rem)] font-medium leading-[1.08] tracking-tight">A good question.<br /><span className="italic text-emerald">A clearer next step.</span></h1>
                <p className="mt-5 max-w-lg text-sm leading-relaxed text-muted sm:text-base">Explore UL’s public pages and documents with an assistant that shows its sources and makes missing information clear.</p>
                <div className="mt-7 grid gap-3 sm:mt-9 sm:grid-cols-2">
                  {STARTERS.map(({ label, question, icon: Icon, detail }) => (
                    <button key={label} onClick={() => send(question)} disabled={busy || !clientId} className="group flex min-h-20 min-w-0 items-start gap-3 rounded-2xl border border-border bg-surface p-4 text-left transition hover:border-emerald/60 hover:bg-emerald-soft/30 disabled:opacity-60 sm:p-5">
                      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-emerald" aria-hidden />
                      <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{label}</span><span className="mt-1 block text-xs leading-relaxed text-muted">{detail}</span></span>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-muted transition group-hover:text-emerald" aria-hidden />
                    </button>
                  ))}
                </div>
                <p className="mt-5 flex items-center gap-2 text-[11px] leading-relaxed text-muted"><ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden /> Independent guidance. Official sources. Your next step.</p>
              </motion.div>
            ) : (
              <ol className="space-y-8">
                {messages.map((m) => (
                  <motion.li key={m.key} initial={reducedMotion ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
                    {m.role === "user" ? (
                      <div className="flex justify-end">
                        <div className="max-w-[92%] whitespace-pre-wrap break-words [overflow-wrap:anywhere] rounded-2xl sm:max-w-[85%] rounded-br-md bg-forest px-4 py-2.5 text-[0.95rem] text-white">{m.content}</div>
                      </div>
                    ) : (
                      <div className="flex gap-3">
                        <div className="mt-0.5 hidden h-8 w-8 shrink-0 place-items-center rounded-full border border-border bg-surface sm:grid" aria-hidden>
                          <svg viewBox="0 0 32 32" className="h-5 w-5"><path d="M16 5l3.4 11L16 27l-3.4-11L16 5Z" fill="var(--emerald)" /></svg>
                        </div>
                        <div className="min-w-0 flex-1">
                          {(m.mode || m.highStakes || (m.flags?.length ?? 0) > 0) && !m.streaming ? (
                            <div className="mb-2 flex flex-wrap gap-1.5">
                              {m.mode === "clarification" && <Badge tone="green">Just one detail</Badge>}
                              {m.mode === "extractive" && <Badge tone="warn">Extractive mode — quoting sources directly</Badge>}
                              {m.mode === "insufficient" && <Badge tone="warn"><AlertTriangle className="h-3 w-3" /> Not enough evidence</Badge>}
                              {m.highStakes && <Badge tone="danger">High-stakes topic — verify with UL</Badge>}
                              {m.flags?.includes("year_mismatch") && <Badge tone="warn">Different academic year</Badge>}
                              {m.flags?.includes("unverified_figures") && <Badge tone="warn">Some figures unverified</Badge>}
                            </div>
                          ) : null}
                          {m.error ? (
                            <ErrorBanner message={m.error} onRetry={lastUser ? () => send(lastUser.content, { regenerate: true }) : undefined} />
                          ) : m.content ? (
                            <div className={cn(m.streaming && "typing-caret")} aria-busy={m.streaming}>
                              <Markdown content={m.content} citations={m.citations || []} onCite={setPreview} />
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 text-sm text-muted" role="status">
                              <Loader2 className="h-4 w-4 animate-spin text-emerald" /> {STAGES[m.stage || "classifying"] || "Working…"}
                            </div>
                          )}

                          {!m.streaming && m.citations && m.citations.length > 0 ? (
                            <section className="mt-4" aria-label="Sources">
                              <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted">Sources</p>
                              <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                                {m.citations.map((c, i) => <CitationCard key={c.id} c={c} index={i} onOpen={setPreview} />)}
                              </div>
                            </section>
                          ) : null}

                          {!m.streaming && !m.error && m.content ? (
                            <div className="mt-3 flex flex-wrap items-center gap-1 text-muted">
                              <Tip label={copied === m.key ? "Copied" : "Copy answer"}>
                                <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Copy answer" onClick={() => copy(m)}>
                                  {copied === m.key ? <Check className="h-4 w-4 text-emerald" /> : <Copy className="h-4 w-4" />}
                                </Button>
                              </Tip>
                              {m.key === lastAssistant?.key && lastUser ? (
                                <Tip label="Regenerate">
                                  <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Regenerate answer" disabled={busy} onClick={() => send(lastUser.content, { regenerate: true })}>
                                    <RefreshCw className="h-4 w-4" />
                                  </Button>
                                </Tip>
                              ) : null}
                              {m.id ? (
                                <>
                                  <Tip label="Helpful">
                                    <Button variant="ghost" size="icon" className={cn("h-8 w-8", m.rating === 1 && "text-emerald")} aria-label="Helpful" aria-pressed={m.rating === 1} onClick={() => rate(m, 1)}>
                                      <ThumbsUp className="h-4 w-4" />
                                    </Button>
                                  </Tip>
                                  <Tip label="Not helpful">
                                    <Button variant="ghost" size="icon" className={cn("h-8 w-8", m.rating === -1 && "text-danger")} aria-label="Not helpful" aria-pressed={m.rating === -1} onClick={() => rate(m, -1)}>
                                      <ThumbsDown className="h-4 w-4" />
                                    </Button>
                                  </Tip>
                                </>
                              ) : null}
                            </div>
                          ) : null}

                          {!m.streaming && m.key === lastAssistant?.key && m.followUps && m.followUps.length > 0 ? (
                            <div className="mt-4 flex flex-wrap gap-2" aria-label="Suggested follow-up questions">
                              {m.followUps.map((f) => (
                                <button key={f} onClick={() => send(f)} disabled={busy} className="min-h-10 rounded-xl border border-border bg-surface px-3 py-2 text-left text-xs transition hover:border-emerald hover:text-forest disabled:opacity-50 dark:hover:text-emerald">
                                  {f}
                                </button>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    )}
                  </motion.li>
                ))}
              </ol>
            )}
            <div ref={bottomRef} className="h-4" />
          </div>
        </main>

        <div className="shrink-0 border-t border-border/60 bg-background/95 px-3 pt-3 backdrop-blur sm:px-6" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
          <div className="mx-auto max-w-3xl">
            <AnimatePresence>
              {showFilters && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
                    <label className="sr-only" htmlFor="f-cat">Category</label>
                    <Select id="f-cat" value={category} onChange={(e) => setCategory(e.target.value)} className="h-11 max-w-full">
                      <option value="">All categories</option>
                      {Object.entries(CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </Select>
                    <label className="sr-only" htmlFor="f-year">Academic year</label>
                    <Select id="f-year" value={year} onChange={(e) => setYear(e.target.value)} className="h-11 max-w-full">
                      <option value="">Current academic year</option>
                      {years.map((y) => <option key={y} value={y}>{y}</option>)}
                    </Select>
                    {(category || year) && <Button variant="ghost" size="sm" onClick={() => { setCategory(""); setYear(""); }}>Clear</Button>}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            <form
              onSubmit={(e) => { e.preventDefault(); send(input); }}
              className="flex min-w-0 items-end gap-1 rounded-[20px] border border-border bg-surface p-2 shadow-[0_6px_24px_-12px_rgba(0,0,0,0.2)] focus-within:border-emerald sm:gap-2"
            >
              <Tip label="Filters">
                <Button type="button" variant="ghost" size="icon" aria-label="Search filters" aria-expanded={showFilters} onClick={() => setShowFilters((s) => !s)} className={cn((category || year) && "text-emerald")}>
                  <SlidersHorizontal className="h-4 w-4" />
                </Button>
              </Tip>
              <label htmlFor="composer" className="sr-only">Your question</label>
              <textarea
                id="composer"
                ref={taRef}
                rows={1}
                value={input}
                maxLength={2000}
                onChange={(e) => {
                  setInput(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = Math.min(e.target.scrollHeight, 180) + "px";
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                placeholder="Ask about UL…"
                className="max-h-[min(180px,24dvh)] min-h-11 min-w-0 flex-1 resize-none bg-transparent px-1 py-2.5 text-base outline-none placeholder:text-muted/70"
              />
              {busy ? (
                <Button type="button" size="icon" variant="outline" aria-label="Stop generating" onClick={stop}><Square className="h-4 w-4" /></Button>
              ) : (
                <Button type="submit" size="icon" aria-label="Send" disabled={!input.trim()}><ArrowUp className="h-4 w-4" /></Button>
              )}
            </form>
            <p className="mx-auto mt-2 max-w-xl text-center text-[10px] leading-relaxed text-muted sm:text-[11px]">
              Answers can be incomplete. Check the cited sources and confirm important decisions with the relevant UL office.
            </p>
          </div>
        </div>
      </div>
      <SourcePreview c={preview} onClose={() => setPreview(null)} />
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense fallback={<div className="grid h-dvh place-items-center text-muted"><Loader2 className="h-5 w-5 animate-spin" /></div>}>
      <ChatWorkspace />
    </Suspense>
  );
}
