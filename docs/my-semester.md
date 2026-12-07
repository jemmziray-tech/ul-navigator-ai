# My semester workspace

My semester (`/my-semester`) connects the existing curriculum, module questions, exam lookup and grade planner with a personal plan. It uses the checked-in curriculum snapshot; no new API, paid resource or AI call is needed for planning.

## Student flow

1. Search for a programme and choose its published year/pathway/semester.
2. Select actual modules. Nothing is selected automatically: listed electives are not treated as compulsory.
3. Set a personal confidence status for each selected module. This is separate from academic grades.
4. Add, edit, complete or delete personal deadlines. The next open deadline and overdue/today badges use the browser's local calendar date.
5. Export a JSON backup for another browser, or export open deadlines as all-day iCalendar events. A calendar file is a snapshot, not an automatically updated subscription.

## Data and provenance

The versioned `ul-semester-plan-v1` browser record contains programme and section identifiers, selected module codes, confidence statuses and personal deadlines. Browser writes begin only after saved state is loaded. Storage failures are shown explicitly and backups remain available. No plan is sent to the backend or Gemini. Following an exam link submits the public module code; sending a module question uses the existing chat policy.

Restores validate schema, size, source section, module membership, progress enum, real calendar dates, task IDs and task count. Unrecognised backup fields are discarded. Invalid saved records are not automatically overwritten. Programme replacement, plan clearing and deadline deletion require an in-product confirmation. The workspace holds one active semester, with backup/restore for keeping other semesters. Concurrent editing in several tabs is not coordinated; use one tab for changes.

Published options, pathway notes, source collection date and official links remain visible. The snapshot does not confirm current academic-year applicability, student enrolment, exam appointments or submission deadlines. Personal deadlines are always labelled as student-entered.

The page has noindex metadata and robots guidance. These are crawler hints, not access controls. Anyone using the same browser may see saved plans; clearing the plan or site storage removes them. Exported files remain under the user's control.

## Verification

18 frontend unit tests passed, including backup validation, leap-day/deadline logic and iCalendar escaping, UTF-8 line folding and end dates across year boundaries. Type checking and the production build passed. Browser checks cover plan creation, optional module selection, confidence, a saved deadline after reload, backup and calendar downloads, restore and a 390px mobile viewport. No backend code or resource settings changed.
