"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowDownToLine, ArrowRight, BookOpen, CalendarDays, CheckCheck, ChevronDown, Download, Layers, Plus, ShieldCheck, Trash2, Upload } from "lucide-react";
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

  const completedTasks = plan.tasks.filter(t => t.done).length;
  const confidencePercent = selected.length ? Math.round(confident / selected.length * 100) : 0;

  function clearPlan() {
    if (!window.confirm("Delete your saved semester plan from this browser? Export a backup first to keep a copy.")) return;
    try { localStorage.removeItem(PLAN_KEY); }
    catch { setNotice("Browser storage could not be cleared. Use your browser settings to remove site data."); return; }
    setPlan(emptyPlan()); setTaskModule(""); setEditingId(null); setTaskTitle(""); setDue("");
    setNotice("Semester plan cleared from this browser.");
  }

  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6 sm:pt-12">
        <header className="flex flex-col justify-between gap-6 border-b border-border pb-7 sm:flex-row sm:items-end">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald"><span className="h-1.5 w-1.5 rounded-full bg-emerald" /> Your personal field guide</p>
            <h1 className="mt-3 font-display text-[clamp(2.2rem,5vw,3.8rem)] leading-[1.06] tracking-tight">Your semester,<br className="sm:hidden" /> <span className="italic text-forest dark:text-emerald">in focus.</span></h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted sm:text-base">Make room for what matters. Your modules, study progress and next deadlines, in one quiet place.</p>
          </div>
          <div className="flex shrink-0 items-center gap-3 text-xs text-muted">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-border bg-surface"><ShieldCheck className="h-4 w-4 text-emerald" /></span>
            <p><span className="block font-medium text-foreground">Private to this browser</span><span className="mt-1 block">No account. No AI credits needed.</span></p>
          </div>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3 py-4">
          <p role="status" className="min-w-0 text-xs text-muted">{storage}</p>
          <div className="flex gap-2">
            <Button className="min-h-10" size="sm" variant="outline" disabled={!ready || !plan.courseId} onClick={() => download("my-semester.json", JSON.stringify(plan, null, 2), "application/json")}><Download className="h-3.5 w-3.5" /> Backup</Button>
            <Button className="min-h-10" size="sm" variant="outline" disabled={!ready} onClick={() => backupInput.current?.click()}><Upload className="h-3.5 w-3.5" /> Restore</Button>
            <input ref={backupInput} type="file" accept=".json,application/json" className="sr-only" aria-label="Restore semester backup" onChange={e => { void restore(e.target.files?.[0]); e.target.value = ""; }} />
          </div>
        </div>
        <div role="status" aria-live="polite" className={notice ? "mb-5 rounded-xl border border-emerald/20 bg-emerald-soft px-4 py-3 text-sm text-forest dark:text-emerald" : "sr-only"}>{notice}</div>

        {!ready ? <div className="rounded-3xl border border-border bg-surface p-8 text-sm text-muted">Opening your workspace…</div> : (
          <>
            {!course && (
              <div className="mb-6 grid gap-4 rounded-3xl border border-border bg-surface p-5 sm:grid-cols-3 sm:p-6">
                {[{ n:"01", title:"Find your semester", text:"Start with a published UL programme map." }, { n:"02", title:"Make it your own", text:"Choose the modules you actually take." }, { n:"03", title:"Find your rhythm", text:"Keep your next deadline and study goals in view." }].map(step => (
                  <div key={step.n} className="flex gap-3 sm:block"><span className="font-mono text-xs text-emerald">{step.n}</span><div><h2 className="font-medium sm:mt-3">{step.title}</h2><p className="mt-1 text-xs leading-relaxed text-muted">{step.text}</p></div></div>
                ))}
              </div>
            )}

            <details className="group rounded-2xl border border-border bg-surface" open={!course || undefined}>
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 font-medium [&::-webkit-details-marker]:hidden">
                <span className="flex items-center gap-3"><Layers className="h-4 w-4 shrink-0 text-emerald" />{course ? "Change programme or semester" : "Choose your starting point"}</span><ChevronDown className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
              </summary>
              <div className="grid gap-4 border-t border-border p-5 md:grid-cols-2 sm:p-6">
                <label className="min-w-0 text-xs font-medium text-muted">Search programmes<Input className="mt-2 h-12" value={search} onChange={e => setSearch(e.target.value)} placeholder="LM174, business, nursing…" /></label>
                <label className="min-w-0 text-xs font-medium text-muted">Programme<Select className="mt-2 h-12 w-full min-w-0 max-w-full" value={matches.some(c => c.id === courseId) ? courseId : ""} onChange={e => { setCourseId(e.target.value); setSectionId(courses.find(c => c.id === e.target.value)?.sections[0]?.id || ""); }}><option value="" disabled>{matches.length ? "Choose programme" : "No matching programmes"}</option>{matches.map(c => <option key={c.id} value={c.id}>{c.code ? `${c.code} · ` : ""}{c.title}</option>)}</Select></label>
                <label className="min-w-0 text-xs font-medium text-muted">Published year / pathway / semester<Select className="mt-2 h-12 w-full min-w-0 max-w-full" value={sectionId} onChange={e => setSectionId(e.target.value)}>{chosen?.sections.map(s => <option key={s.id} value={s.id}>{s.yearLabel} · {s.semester}</option>)}</Select></label>
                <div className="flex flex-col justify-end"><Button className="h-12 w-full sm:w-fit" disabled={!chosenSection} onClick={startPlan}>{course ? "Replace semester plan" : "Create my plan"}<ArrowRight className="h-4 w-4" /></Button></div>
                {!course && <p className="text-xs leading-relaxed text-muted md:col-span-2">This starts a personal plan, not a university registration. Published options and pathways stay visible so you can select the right modules.</p>}
              </div>
            </details>

            {course && section && (
              <>
                <div className="mt-8 min-w-0 rounded-3xl border border-border bg-surface px-5 py-6 sm:px-7">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium"><Badge tone="green">{course.code || "Your programme"}</Badge><span className="text-muted">{section.yearLabel} / {section.semester}</span></div>
                  <h2 className="mt-3 max-w-3xl font-display text-2xl leading-tight tracking-tight sm:text-3xl">{course.title}</h2>
                  <p className="mt-3 max-w-2xl text-xs leading-relaxed text-muted">Published snapshot · collected {course.checkedAt.slice(0,10)}. Academic-year applicability is unconfirmed. Listed options are not automatically compulsory.</p>
                  <div className="mt-5 grid grid-cols-3 gap-3 border-t border-border pt-5">
                    {[{ value:selected.length, label:"My modules", icon:BookOpen }, { value:pending.length, label:"Open deadlines", icon:CalendarDays }, { value:`${confident}/${selected.length}`, label:"Feeling confident", icon:CheckCheck }].map(x => (
                      <div key={x.label} className="min-w-0"><x.icon className="h-4 w-4 text-emerald" /><p className="mt-2 font-display text-3xl tabular-nums sm:text-4xl">{x.value}</p><p className="mt-1 text-[11px] leading-relaxed text-muted sm:text-xs">{x.label}</p></div>
                    ))}
                  </div>
                  {selected.length > 0 && <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label="Modules you feel confident in" aria-valuenow={confidencePercent} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-emerald transition-[width] motion-reduce:transition-none" style={{width:`${confidencePercent}%`}} /></div>}
                </div>

                <div className="mt-7 grid min-w-0 items-start gap-7 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
                  <section aria-labelledby="my-modules" className="min-w-0">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 id="my-modules" className="font-display text-2xl">Your modules</h2><Link className="inline-flex min-h-10 items-center text-xs text-emerald underline underline-offset-4" href={`/curricula?course=${course.code || course.id}`}>Explore curriculum <ArrowRight className="ml-1 h-3 w-3" /></Link></div>
                    <p className="mb-4 text-xs leading-relaxed text-muted">Tick the modules you take. Confidence is a personal study check, separate from grades.</p>
                    <div className="space-y-3">
                      {modules.map(m => {
                        const included = plan.modules.includes(m.code);
                        return (
                          <Card key={m.code} className={`min-w-0 overflow-hidden p-4 sm:p-5 ${included ? "border-emerald/40 shadow-[0_2px_12px_-8px_var(--emerald)]" : ""}`}>
                            <label className="flex min-h-11 cursor-pointer items-start gap-3"><input type="checkbox" checked={included} onChange={() => toggleModule(m.code)} className="mt-1 h-5 w-5 shrink-0 accent-emerald" /><span className="min-w-0"><span className="font-mono text-[11px] font-medium text-emerald">{m.code}</span><span className="mt-1 block text-sm font-medium leading-relaxed">{m.title}</span><span className="mt-1 block text-[11px] leading-relaxed text-muted">{m.group}</span></span></label>
                            {included && (
                              <div className="mt-4 border-t border-border pt-4">
                                <label className="block text-xs text-muted">Study progress<Select aria-label={`Study progress for ${m.code}`} className="mt-2 h-11 w-full min-w-0 max-w-full" value={plan.progress[m.code] || "new"} onChange={e => { const value = e.target.value as StudyStatus; setPlan(p => ({ ...p, progress: { ...p.progress, [m.code]: value } })); }}>{statuses.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}</Select></label>
                                <div className="mt-3 flex flex-wrap gap-x-4 text-xs font-medium text-emerald"><Link className="inline-flex min-h-10 items-center" href={`/chat?q=${encodeURIComponent(`What will I learn in ${m.code}? Explain its published syllabus and cite official sources.`)}`}>Ask about module ↗</Link><Link className="inline-flex min-h-10 items-center" href={`/exams?module=${m.code}`}>Check exam ↗</Link><a className="inline-flex min-h-10 items-center" href={m.url} target="_blank" rel="noreferrer">Official descriptor ↗</a></div>
                              </div>
                            )}
                          </Card>
                        );
                      })}
                    </div>
                    <details className="mt-4 rounded-xl border border-border px-4 py-1 text-xs leading-relaxed text-muted"><summary className="min-h-11 cursor-pointer py-3 font-medium">About this published semester map</summary><div className="pb-4"><p>Snapshot collected {course.checkedAt.slice(0,10)}. Academic-year applicability is unconfirmed. Select your actual modules; listed options are not automatically compulsory.</p><a className="mt-2 inline-flex min-h-10 items-center text-emerald underline underline-offset-4" href={section.sourceUrl} target="_blank" rel="noreferrer">Check official course content ↗</a>{section.notes.length > 0 && <div className="mt-3 space-y-2 border-t border-border pt-3">{section.notes.map((n,i) => <p key={i}>{n}</p>)}</div>}</div></details>
                  </section>

                  <section aria-labelledby="deadlines" className="min-w-0 space-y-4">
                    <Card className="min-w-0 p-5 sm:p-6">
                      <div className="flex items-center justify-between gap-3"><h2 id="deadlines" className="font-display text-2xl">What’s next?</h2><CalendarDays className="h-5 w-5 shrink-0 text-emerald" /></div>
                      <p className="mt-2 text-xs leading-relaxed text-muted">Assignments, revision goals or reminders. Dates here are entered by you, not imported from UL.</p>
                      {pending.length > 0 && <div className="mt-5 rounded-2xl border border-emerald/20 bg-emerald-soft p-4"><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-forest dark:text-emerald">Next on your list · {pending[0].due}</p><p className="mt-2 break-words text-sm font-medium leading-relaxed">{pending[0].title}</p>{pending[0].module && <p className="mt-2 font-mono text-[11px] text-muted">{pending[0].module}</p>}</div>}
                      <form onSubmit={addTask} className="mt-5 space-y-4">
                        <label className="block text-xs font-medium text-muted">Deadline or study goal<Input id="deadline-title" className="mt-2 h-11" required maxLength={160} value={taskTitle} onChange={e => setTaskTitle(e.target.value)} placeholder="One thing to move forward…" /></label>
                        <div className="grid min-w-0 grid-cols-1 gap-3 min-[380px]:grid-cols-2"><label className="min-w-0 text-xs font-medium text-muted">Module<Select className="mt-2 h-11 w-full min-w-0" value={taskModule} onChange={e => setTaskModule(e.target.value)}><option value="">General</option>{selected.map(m => <option key={m.code}>{m.code}</option>)}</Select></label><label className="min-w-0 text-xs font-medium text-muted">Due date<Input className="mt-2 h-11 min-w-0 max-w-full" type="date" required value={due} onChange={e => setDue(e.target.value)} /></label></div>
                        <div className="flex flex-wrap gap-2"><Button className="min-h-11" type="submit" disabled={!editingId && plan.tasks.length >= 200}><Plus className="h-4 w-4" />{editingId ? "Save changes" : "Add deadline"}</Button>{editingId && <Button className="min-h-11" variant="ghost" type="button" onClick={() => { setEditingId(null); setTaskTitle(""); setDue(""); }}>Cancel edit</Button>}</div>
                      </form>
                    </Card>
                    {!plan.tasks.length ? (
                      <div className="rounded-2xl border border-dashed border-border px-5 py-7 text-center"><span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-surface-2"><CheckCheck className="h-4 w-4 text-muted" /></span><p className="mt-3 text-sm font-medium">A clear page. A good place to start.</p><p className="mx-auto mt-2 max-w-xs text-xs leading-relaxed text-muted">Add one deadline above. Your next step will be right here when you need it.</p></div>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">Your list <span className="ml-1 font-normal text-muted">{completedTasks}/{plan.tasks.length} done</span></h3><Button className="min-h-10" size="sm" variant="outline" disabled={!pending.length} onClick={() => { download("my-semester.ics", exportCalendar(plan.tasks), "text/calendar;charset=utf-8"); setNotice("Calendar exported. Import the .ics file in your calendar; future changes here do not sync automatically."); }}><ArrowDownToLine className="h-3.5 w-3.5" /> Calendar</Button></div>
                        <ul className="space-y-3">
                          {[...plan.tasks].sort((a,b) => Number(a.done)-Number(b.done) || a.due.localeCompare(b.due)).map(t => {
                            const state = deadlineState(t, today);
                            return (
                              <li key={t.id} className="min-w-0 rounded-2xl border border-border bg-surface p-4">
                                <label className="flex min-h-11 min-w-0 cursor-pointer items-start gap-3"><input type="checkbox" checked={t.done} onChange={() => setPlan(p => ({ ...p, tasks: p.tasks.map(x => x.id === t.id ? { ...x, done: !x.done } : x) }))} className="mt-0.5 h-5 w-5 shrink-0 accent-emerald" /><span className="min-w-0 flex-1"><span className={`block break-words text-sm leading-relaxed ${t.done ? "line-through text-muted" : "font-medium"}`}>{t.title}</span><span className="mt-2 flex flex-wrap items-center gap-2"><span className="text-[11px] text-muted">{t.module ? `${t.module} · ` : ""}{t.due}</span><Badge tone={state === "overdue" ? "danger" : state === "today" ? "warn" : state === "done" ? "green" : "neutral"}>{state === "done" ? "Done" : state === "today" ? "Due today" : state === "overdue" ? "Overdue" : "Upcoming"}</Badge></span></span></label>
                                <div className="mt-2 flex justify-end gap-1 border-t border-border pt-2"><Button className="min-h-10" variant="ghost" size="sm" aria-label={`Edit ${t.title}`} onClick={() => { setEditingId(t.id); setTaskTitle(t.title); setTaskModule(t.module); setDue(t.due); document.getElementById("deadline-title")?.focus(); }}>Edit</Button><Button className="h-10 w-10" variant="ghost" size="icon" aria-label={`Delete ${t.title}`} onClick={() => { if (window.confirm(`Delete “${t.title}”?`)) { setPlan(p => ({ ...p, tasks: p.tasks.filter(x => x.id !== t.id) })); if (editingId === t.id) { setEditingId(null); setTaskTitle(""); setDue(""); } } }}><Trash2 className="h-3.5 w-3.5 text-muted" /></Button></div>
                              </li>
                            );
                          })}
                        </ul>
                        <p className="text-[11px] leading-relaxed text-muted">Calendar exports contain open deadlines as all-day events. They don’t create automatic reminders or a live subscription.</p>
                      </>
                    )}
                    <Link href="/grade-planner" className="group flex min-h-16 items-center justify-between gap-4 rounded-2xl border border-border bg-surface px-5 py-4 text-sm font-medium transition-colors hover:border-emerald/50"><span>Working towards a grade target?<span className="mt-1 block text-xs font-normal text-muted">Try a grade mix in the planner.</span></span><ArrowRight className="h-4 w-4 shrink-0 text-emerald transition-transform group-hover:translate-x-1 motion-reduce:transform-none" /></Link>
                  </section>
                </div>

                <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5"><p className="max-w-xl text-[11px] leading-relaxed text-muted">Anyone using this browser can see your plan. Clearing browser data removes it. Back it up regularly and keep sensitive personal information out of task titles.</p><Button className="min-h-10" variant="ghost" size="sm" onClick={clearPlan}><Trash2 className="h-3.5 w-3.5" /> Clear my plan</Button></div>
              </>
            )}
            {!course && <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-muted"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Saved on this browser, without cloud sync. Export a backup before moving to another device or clearing your browser data.</p>}
          </>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
