"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, CalendarDays, CheckCheck, Download, Plus, ShieldCheck, Trash2, Upload } from "lucide-react";
import snapshot from "@/data/curricula.json";
import { SiteHeader, SiteFooter } from "@/components/site";
import { Badge, Button, Card, Input, Select } from "@/components/ui";
import { PLAN_KEY, deadlineState, emptyPlan, exportCalendar, parsePlan, selectSection, validDate, type SemesterCourse, type SemesterPlan, type StudyStatus } from "@/lib/semester-plan";

const courses = (snapshot.courses as SemesterCourse[]).filter(c => c.sections.length);
const statuses: { value: StudyStatus; label: string }[] = [{ value: "new", label: "Not started" }, { value: "studying", label: "Working on it" }, { value: "confident", label: "Feeling confident" }];
function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function localToday() { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`; }

export function SemesterWorkspace() {
  const [plan, setPlan] = useState<SemesterPlan>(emptyPlan);
  const [ready, setReady] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [storage, setStorage] = useState("Loading your workspace…");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [courseId, setCourseId] = useState(courses[0]?.id || "");
  const [sectionId, setSectionId] = useState(courses[0]?.sections[0]?.id || "");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskModule, setTaskModule] = useState("");
  const [due, setDue] = useState("");
  const [today, setToday] = useState("");
  const backupInput = useRef<HTMLInputElement>(null);
  // Read before enabling writes, so hydration never replaces an existing plan.
  const canWrite = useRef(true);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PLAN_KEY);
      if (raw) { const saved = parsePlan(raw, courses); setPlan(saved); setCourseId(saved.courseId); setSectionId(saved.sectionId); }
      setStorage("Saved on this browser");
    } catch { canWrite.current = false; setStorage("Browser saving unavailable. Export a backup before leaving."); }
    setToday(localToday()); setReady(true);
    const timer = setInterval(() => setToday(localToday()), 60000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!ready || !canWrite.current || !plan.courseId) return;
    try { localStorage.setItem(PLAN_KEY, JSON.stringify(plan)); setStorage("Saved on this browser"); }
    catch { setStorage("Changes could not be saved. Export a backup before leaving."); }
  }, [plan, ready]);

  const chosen = courses.find(c => c.id === courseId);
  const chosenSection = chosen?.sections.find(s => s.id === sectionId);
  const course = courses.find(c => c.id === plan.courseId);
  const section = course?.sections.find(s => s.id === plan.sectionId);
  const modules = section?.modules.filter((m, i, all) => all.findIndex(x => x.code === m.code) === i) || [];
  const selected = modules.filter(m => plan.modules.includes(m.code));
  const pending = plan.tasks.filter(t => !t.done).sort((a,b) => a.due.localeCompare(b.due));
  const confident = selected.filter(m => plan.progress[m.code] === "confident").length;
  const matches = courses.filter(c => `${c.code || ""} ${c.title}`.toLowerCase().includes(search.trim().toLowerCase()));

  function startPlan() {
    if (!chosen || !chosenSection) return;
    if (plan.courseId && !window.confirm("Replace your current semester plan? Export a backup first if you want to keep its modules and deadlines.")) return;
    canWrite.current = true;
    setPlan(selectSection(chosen, chosenSection)); setTaskModule(""); setEditingId(null); setTaskTitle(""); setDue(""); setNotice("Semester ready. Choose the modules you are actually taking.");
  }
  async function restore(file?: File) {
    if (!file) return;
    try {
      if (file.size > 200000) throw new Error("This backup is too large.");
      const restored = parsePlan(await file.text(), courses);
      if (plan.courseId && !window.confirm("Replace this semester plan with the backup?")) return;
      canWrite.current = true; setPlan(restored); setCourseId(restored.courseId); setSectionId(restored.sectionId); setTaskModule(""); setEditingId(null); setTaskTitle(""); setDue(""); setNotice("Backup restored.");
    } catch (e) { setNotice(e instanceof Error ? e.message : "Unable to read this backup."); }
  }
  function toggleModule(code: string) {
    if (plan.modules.includes(code) && plan.tasks.some(t => t.module === code) && !window.confirm("Remove this module? Its deadlines will stay in your plan as general deadlines.")) return;
    setPlan(p => {
      const removing = p.modules.includes(code);
      const progress = { ...p.progress }; if (removing) delete progress[code]; else progress[code] = "new";
      return { ...p, modules: removing ? p.modules.filter(c => c !== code) : [...p.modules, code], progress, tasks: p.tasks.map(t => removing && t.module === code ? { ...t, module: "" } : t) };
    });
    if (taskModule === code) setTaskModule("");
  }
  function addTask(e: React.FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim() || !validDate(due) || (!editingId && plan.tasks.length >= 200)) { setNotice("Enter a title and valid date. A plan can hold up to 200 deadlines."); return; }
    setPlan(p => ({ ...p, tasks: editingId ? p.tasks.map(t => t.id === editingId ? { ...t, title: taskTitle.trim(), module: taskModule, due } : t) : [...p.tasks, { id: crypto.randomUUID(), title: taskTitle.trim(), module: taskModule, due, done: false }] }));
    setEditingId(null); setTaskTitle(""); setDue(""); setNotice("Deadline saved. Calendar exports use the date you entered.");
  }

  return <><SiteHeader /><main id="main" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
    <div className="flex flex-wrap items-start justify-between gap-5">
      <div><Badge tone="green"><BookOpen className="h-3 w-3" /> My semester</Badge><h1 className="mt-4 font-display text-4xl sm:text-5xl">A little more clarity.<br />A plan that’s yours.</h1><p className="mt-4 max-w-xl text-muted">Your modules, next deadlines and study progress, together. Build from UL’s published semester maps and make the plan your own.</p></div>
      <div className="rounded-2xl border border-border bg-emerald-soft p-4 text-sm"><ShieldCheck className="mb-2 h-5 w-5 text-emerald" /><p className="font-medium">No account. No AI credits needed.</p><p className="mt-1 max-w-xs text-xs text-muted">Stored on this browser, without cloud sync. Export a backup to move your plan to another device.</p></div>
    </div>
    <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-y border-border py-4"><p role="status" className="text-xs text-muted">{storage}</p><div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={!ready || !plan.courseId} onClick={() => download("my-semester.json", JSON.stringify(plan, null, 2), "application/json")}><Download className="h-3 w-3" /> Backup</Button><Button size="sm" variant="outline" disabled={!ready} onClick={() => backupInput.current?.click()}><Upload className="h-3 w-3" /> Restore</Button><input ref={backupInput} type="file" accept=".json,application/json" className="sr-only" aria-label="Restore semester backup" onChange={e => { void restore(e.target.files?.[0]); e.target.value = ""; }} /></div></div>
    <p role="status" aria-live="polite" className="mt-3 text-sm text-emerald">{notice}</p>
    {!ready ? <p className="py-10">Loading your workspace…</p> : <>
      <details className="mt-5 rounded-2xl border border-border bg-surface p-5" open={!course || undefined}>
        <summary className="cursor-pointer font-semibold">{course ? "Change programme or semester" : "1. Choose your semester"}</summary>
        <div className="mt-5 grid gap-4 md:grid-cols-2"><label className="text-sm">Search programmes<Input className="mt-2" value={search} onChange={e => setSearch(e.target.value)} placeholder="LM174, business, nursing…" /></label><label className="text-sm">Programme<Select className="mt-2 w-full" value={matches.some(c => c.id === courseId) ? courseId : ""} onChange={e => { setCourseId(e.target.value); setSectionId(courses.find(c => c.id === e.target.value)?.sections[0]?.id || ""); }}><option value="" disabled>{matches.length ? "Choose programme" : "No matching programmes"}</option>{matches.map(c => <option key={c.id} value={c.id}>{c.code ? `${c.code} · ` : ""}{c.title}</option>)}</Select></label><label className="text-sm">Published year / pathway / semester<Select className="mt-2 w-full" value={sectionId} onChange={e => setSectionId(e.target.value)}>{chosen?.sections.map(s => <option key={s.id} value={s.id}>{s.yearLabel} · {s.semester}</option>)}</Select></label><div className="flex items-end"><Button disabled={!chosenSection} onClick={startPlan}>{course ? "Replace semester plan" : "Create my plan"}<ArrowRight className="h-4 w-4" /></Button></div></div>
      </details>
      {course && section && <>
        <div className="mt-8"><p className="text-xs uppercase tracking-widest text-emerald">{course.code || "Your programme"} · {section.yearLabel} · {section.semester}</p><h2 className="mt-2 font-display text-2xl sm:text-3xl">{course.title}</h2><p className="mt-3 text-xs leading-relaxed text-muted">Published snapshot collected {course.checkedAt.slice(0,10)}. Academic-year applicability is unconfirmed. Select your actual modules; listed options are not automatically compulsory. <a className="text-emerald underline" href={section.sourceUrl} target="_blank" rel="noreferrer">Check official course content</a></p>{section.notes.length > 0 && <div className="mt-3 rounded-xl bg-surface-2 p-3 text-xs text-muted">{section.notes.map((n,i) => <p key={i}>{n}</p>)}</div>}</div>
        <div className="my-6 grid grid-cols-3 gap-3">{[{ value: selected.length, label: "My modules", icon: BookOpen }, { value: pending.length, label: "Open deadlines", icon: CalendarDays }, { value: `${confident}/${selected.length}`, label: "Feeling confident", icon: CheckCheck }].map(x => <Card key={x.label} className="p-4 sm:p-5"><x.icon className="h-4 w-4 text-emerald" /><p className="mt-3 text-3xl font-semibold tabular-nums">{x.value}</p><p className="mt-1 text-xs text-muted">{x.label}</p></Card>)}</div>
        <div className="grid items-start gap-6 lg:grid-cols-[1.15fr_1fr]">
          <section aria-labelledby="my-modules"><div className="mb-4 flex items-center justify-between gap-3"><h2 id="my-modules" className="text-xl font-semibold">Your modules</h2><Link className="text-xs text-emerald underline" href={`/curricula?course=${course.code || course.id}`}>Explore curriculum</Link></div><p className="mb-4 text-sm text-muted">Tick the modules you take. Confidence is a personal study check, separate from grades.</p><div className="space-y-3">{modules.map(m => { const included = plan.modules.includes(m.code); return <Card key={m.code} className={`p-4 ${included ? "border-emerald/40" : "opacity-80"}`}><label className="flex cursor-pointer items-start gap-3"><input type="checkbox" checked={included} onChange={() => toggleModule(m.code)} className="mt-1 h-4 w-4 accent-emerald" /><span className="min-w-0"><span className="font-mono text-xs text-emerald">{m.code}</span><span className="mt-1 block font-medium">{m.title}</span><span className="mt-1 block text-xs text-muted">{m.group}</span></span></label>{included && <div className="mt-4 border-t border-border pt-3"><label className="flex flex-wrap items-center gap-2 text-xs text-muted">Study progress<Select aria-label={`Study progress for ${m.code}`} className="max-w-full flex-1" value={plan.progress[m.code] || "new"} onChange={e => { const value = e.target.value as StudyStatus; setPlan(p => ({ ...p, progress: { ...p.progress, [m.code]: value } })); }}>{statuses.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}</Select></label><div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-emerald"><Link href={`/chat?q=${encodeURIComponent(`What will I learn in ${m.code}? Explain its published syllabus and cite official sources.`)}`}>Ask about module ↗</Link><Link href={`/exams?module=${m.code}`}>Check exam ↗</Link><a href={m.url} target="_blank" rel="noreferrer">Official descriptor ↗</a></div></div>}</Card>; })}</div></section>
          <section aria-labelledby="deadlines" className="space-y-4"><Card className="p-5"><h2 id="deadlines" className="text-xl font-semibold">What’s next?</h2><p className="mt-2 text-sm text-muted">Add assignments, revision goals or reminders. Dates here are entered by you, not imported from UL.</p>{pending.length > 0 && <div className="mt-4 rounded-xl bg-emerald-soft p-4"><p className="text-xs text-muted">Next open deadline · {pending[0].due}</p><p className="mt-1 font-medium break-words">{pending[0].title}</p>{pending[0].module && <p className="mt-1 text-xs text-emerald">{pending[0].module}</p>}</div>}
            <form onSubmit={addTask} className="mt-5 space-y-3"><label className="block text-xs text-muted">Deadline or study goal<Input id="deadline-title" className="mt-1" required maxLength={160} value={taskTitle} onChange={e => setTaskTitle(e.target.value)} placeholder="Finish the programming lab" /></label><div className="grid grid-cols-2 gap-3"><label className="min-w-0 text-xs text-muted">Module<Select className="mt-1 w-full" value={taskModule} onChange={e => setTaskModule(e.target.value)}><option value="">General</option>{selected.map(m => <option key={m.code}>{m.code}</option>)}</Select></label><label className="min-w-0 text-xs text-muted">Due date<Input className="mt-1 min-w-0" type="date" required value={due} onChange={e => setDue(e.target.value)} /></label></div><div className="flex gap-2"><Button type="submit" disabled={!editingId && plan.tasks.length >= 200}><Plus className="h-4 w-4" />{editingId ? "Save changes" : "Add deadline"}</Button>{editingId && <Button variant="ghost" type="button" onClick={() => { setEditingId(null); setTaskTitle(""); setDue(""); }}>Cancel edit</Button>}</div></form>
          </Card>
          {!plan.tasks.length ? <Card className="border-dashed p-6 text-center"><CalendarDays className="mx-auto h-6 w-6 text-muted" /><p className="mt-3 font-medium">Room for your next step.</p><p className="mt-2 text-sm text-muted">Add one deadline to start your plan.</p></Card> : <><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-semibold">Deadlines</h3><Button size="sm" variant="outline" disabled={!pending.length} onClick={() => { download("my-semester.ics", exportCalendar(plan.tasks), "text/calendar;charset=utf-8"); setNotice("Calendar exported. Import the .ics file in your calendar; future changes here do not sync automatically."); }}><Download className="h-3 w-3" /> Calendar export</Button></div><ul className="space-y-3">{[...plan.tasks].sort((a,b) => Number(a.done)-Number(b.done) || a.due.localeCompare(b.due)).map(t => { const state = deadlineState(t, today); return <li key={t.id} className="flex items-start gap-3 rounded-xl border border-border bg-surface p-4"><label className="flex min-w-0 flex-1 gap-3"><input type="checkbox" checked={t.done} onChange={() => setPlan(p => ({ ...p, tasks: p.tasks.map(x => x.id === t.id ? { ...x, done: !x.done } : x) }))} className="mt-1 h-4 w-4 accent-emerald" /><span className="min-w-0"><span className={`block break-words text-sm ${t.done ? "line-through text-muted" : "font-medium"}`}>{t.title}</span><span className="mt-2 flex flex-wrap items-center gap-2"><span className="text-xs text-muted">{t.module ? `${t.module} · ` : ""}{t.due}</span><Badge tone={state === "overdue" ? "danger" : state === "today" ? "warn" : state === "done" ? "green" : "neutral"}>{state === "done" ? "Done" : state === "today" ? "Due today" : state === "overdue" ? "Overdue" : "Upcoming"}</Badge></span></span></label><Button variant="ghost" size="sm" aria-label={`Edit ${t.title}`} onClick={() => { setEditingId(t.id); setTaskTitle(t.title); setTaskModule(t.module); setDue(t.due); document.getElementById("deadline-title")?.focus(); }}>Edit</Button><Button variant="ghost" size="icon" aria-label={`Delete ${t.title}`} onClick={() => { if (window.confirm(`Delete “${t.title}”?`)) { setPlan(p => ({ ...p, tasks: p.tasks.filter(x => x.id !== t.id) })); if (editingId === t.id) { setEditingId(null); setTaskTitle(""); setDue(""); } } }}><Trash2 className="h-4 w-4" /></Button></li>; })}</ul><p className="text-xs text-muted">Calendar exports contain open deadlines as all-day events. They don’t create automatic reminders or a live subscription.</p></>}
          <Button asChild variant="subtle" className="w-full"><Link href="/grade-planner">Explore a grade target <ArrowRight className="h-4 w-4" /></Link></Button>
        </section></div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5"><p className="max-w-xl text-xs text-muted">Anyone using this browser can see your plan. Clearing browser data removes it. Back it up regularly and keep sensitive personal information out of task titles.</p><Button variant="ghost" size="sm" onClick={() => { if (window.confirm("Delete your saved semester plan from this browser? Export a backup first to keep a copy.")) { try { localStorage.removeItem(PLAN_KEY); } catch { setNotice("Browser storage could not be cleared. Use your browser settings to remove site data."); return; } setPlan(emptyPlan()); setTaskModule(""); setEditingId(null); setTaskTitle(""); setDue(""); setNotice("Semester plan cleared from this browser."); } }}><Trash2 className="h-3 w-3" /> Clear my plan</Button></div>
      </>}
    </>}
  </main><SiteFooter /></>;
}
