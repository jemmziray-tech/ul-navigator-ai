import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePlan, selectSection, emptyPlan, validDate, deadlineState, exportCalendar } from "../src/lib/semester-plan.ts";
const section = { id: "semester-1", yearLabel: "Year 1", semester: "Semester 1", modules: [{ code:"CS4141", title:"Programming", group:"Listed modules", url:"https://bookofmodules.ul.ie/" }], notes:[], sourceUrl:"https://www.ul.ie/" };
const course = { id:"lm174", title:"AI", code:"LM174", checkedAt:"2026-11-21", sections:[section] };
const task = { id:"deadline-1", title:"Lab, part 1; review\nnext", module:"CS4141", due:"2026-12-31", done:false };
const saved = { ...selectSection(course, section), modules:["CS4141"], progress:{ CS4141:"studying" }, tasks:[task] };

test("backups round trip only catalogue-backed modules and personal state", () => {
  assert.deepEqual(parsePlan(JSON.stringify(saved), [course]), saved);
  assert.deepEqual(selectSection(course, section).modules, []); // Never silently enroll in electives.
  const polluted = {...saved, extra:"ignored", progress:{...saved.progress, alien:"confident"}};
  assert.deepEqual(parsePlan(JSON.stringify(polluted), [course]), saved);
});
test("malformed or incompatible backups fail without accepting corrupt personal records", () => {
  for (const p of [null, emptyPlan(), {...saved, version:2}, {...saved, modules:["CS9999"]}, {...saved, sectionId:"missing"}, {...saved, progress:{CS4141:"mastered"}}, {...saved, tasks:[{...task, due:"2026-02-30"}]}, {...saved, tasks:[{...task, module:"CS9999"}]}, {...saved, tasks:[task,task]}, {...saved, tasks:[{...task, done:"false"}]}, {...saved,tasks:[{...task,id:"x\r\nBEGIN:VEVENT"}]}]) {
    assert.throws(() => parsePlan(JSON.stringify(p), [course]));
  }
  assert.throws(() => parsePlan(" ".repeat(200001), [course]));
});
test("deadlines use calendar dates including leap days and completion overrides overdue", () => {
  assert.equal(validDate("2028-02-29"),true); assert.equal(validDate("2026-02-29"),false);
  assert.equal(validDate("2026-13-01"),false); assert.equal(validDate("7 December"),false);
  assert.equal(deadlineState(task,"2027-01-01"),"overdue");
  assert.equal(deadlineState(task,"2026-12-31"),"today");
  assert.equal(deadlineState({...task,done:true},"2027-01-01"),"done");
});
test("calendar export preserves date across year boundaries and escapes untrusted titles", () => {
  const text = exportCalendar([task,{...task,id:"done",done:true}],new Date("2026-12-07T10:00:00Z"));
  const unfolded = text.replace(/\r\n /g,"");
  assert.equal((text.match(/BEGIN:VEVENT/g)||[]).length,1);
  assert.match(text,/DTSTART;VALUE=DATE:20261231/); assert.match(text,/DTEND;VALUE=DATE:20270101/);
  assert.ok(unfolded.includes("Lab\\, part 1\\; review\\nnext"));
  assert.ok(unfolded.includes("Not an official UL appointment."));
  const long = exportCalendar([{...task,title:"学".repeat(80)}]);
  for (const line of long.split("\r\n")) assert.ok(Buffer.byteLength(line) <= 75);
  assert.equal(exportCalendar([]).includes("BEGIN:VEVENT"),false);
});
