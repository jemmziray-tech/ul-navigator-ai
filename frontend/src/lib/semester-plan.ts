export type SemesterModule = { code: string; title: string; group: string; url: string };
export type SemesterSection = { id: string; yearLabel: string; semester: string; modules: SemesterModule[]; notes: string[]; sourceUrl: string };
export type SemesterCourse = { id: string; title: string; code: string | null; checkedAt: string; sections: SemesterSection[] };
export type StudyStatus = "new" | "studying" | "confident";
export type Deadline = { id: string; title: string; module: string; due: string; done: boolean };
export type SemesterPlan = { version: 1; courseId: string; sectionId: string; modules: string[]; progress: Record<string, StudyStatus>; tasks: Deadline[] };
export const PLAN_KEY = "ul-semester-plan-v1";
export const emptyPlan = (): SemesterPlan => ({ version: 1, courseId: "", sectionId: "", modules: [], progress: {}, tasks: [] });
export function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
export function parsePlan(raw: string, courses: SemesterCourse[]): SemesterPlan {
  if (raw.length > 200000) throw new Error("This backup is too large.");
  const p = JSON.parse(raw);
  const course = courses.find(c => c.id === p?.courseId);
  const section = course?.sections.find(s => s.id === p?.sectionId);
  if (p?.version !== 1 || !section || !Array.isArray(p.modules) || p.modules.length > 100 || !Array.isArray(p.tasks) || p.tasks.length > 200 || !p.progress || typeof p.progress !== "object") throw new Error("Choose a valid My semester backup for a programme in this catalogue.");
  const codes = new Set(section.modules.map(m => m.code));
  if (p.modules.some((m: unknown) => typeof m !== "string" || !codes.has(m))) throw new Error("The backup contains a module outside its source section.");
  const modules = [...new Set<string>(p.modules)];
  const progress: SemesterPlan["progress"] = {};
  for (const code of modules) {
    const status = p.progress[code];
    if (status !== undefined && !["new", "studying", "confident"].includes(status)) throw new Error("Invalid study progress in backup.");
    progress[code] = status || "new";
  }
  const ids = new Set<string>();
  const tasks: Deadline[] = p.tasks.map((t: Deadline) => {
    if (!t || typeof t.id !== "string" || !/^[a-zA-Z0-9-]{1,80}$/.test(t.id) || ids.has(t.id) || typeof t.title !== "string" || !t.title.trim() || t.title.length > 160 || !validDate(t.due) || typeof t.done !== "boolean" || (t.module !== "" && !modules.includes(t.module))) throw new Error("Invalid deadline in backup.");
    ids.add(t.id);
    return { id: t.id, title: t.title.trim(), module: t.module, due: t.due, done: t.done };
  });
  return { version: 1, courseId: course!.id, sectionId: section.id, modules, progress, tasks };
}
export function selectSection(course: SemesterCourse, section: SemesterSection): SemesterPlan {
  return { ...emptyPlan(), courseId: course.id, sectionId: section.id };
}
export function deadlineState(task: Deadline, today: string): "done" | "overdue" | "today" | "upcoming" {
  return task.done ? "done" : task.due < today ? "overdue" : task.due === today ? "today" : "upcoming";
}
const escapeIcs = (s: string) => s.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");
function foldLine(line: string): string {
  const encoder = new TextEncoder(); let out = ""; let width = 0;
  for (const char of line) { const size = encoder.encode(char).length; if (width + size > 75) { out += "\r\n "; width = 1; } out += char; width += size; }
  return out;
}
export function exportCalendar(tasks: Deadline[], now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//UL Navigator//My semester//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const task of tasks.filter(t => !t.done && validDate(t.due))) {
    const end = new Date(task.due + "T00:00:00Z"); end.setUTCDate(end.getUTCDate() + 1);
    lines.push("BEGIN:VEVENT", `UID:${escapeIcs(task.id)}@semester.ul-navigator`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${task.due.replaceAll("-", "")}`, `DTEND;VALUE=DATE:${end.toISOString().slice(0,10).replaceAll("-", "")}`, `SUMMARY:${escapeIcs((task.module ? task.module + " · " : "") + task.title)}`, "DESCRIPTION:Personal planning deadline entered by you. Not an official UL appointment.", "TRANSP:TRANSPARENT", "END:VEVENT");
  }
  return [...lines, "END:VCALENDAR"].map(foldLine).join("\r\n") + "\r\n";
}
