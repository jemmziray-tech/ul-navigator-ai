# UL Navigator AI — Google Play preparation

Prepared 8 December 2026; updated 9 December 2026. This is a reviewable listing and release-preparation record, not evidence that the app has been published or that the hosted service already runs these changes.

## Verified Console progress — 9 December 2026

The developer explicitly approved the app-policy and US export declarations, and **UL Navigator AI** has been created as a free app in Play Console. The signed version **1 (1.0.0)** was accepted and saved as an **internal-testing draft**; it has not been rolled out to testers or published publicly. Initial Play validation reported two warnings: no testers selected and no deobfuscation file. The Android build does not enable code minification. Since that initial check, the **UL Navigator AI — Owner testing** email list was created with the existing public developer email as its sole member, selected and saved for the internal track. The old Study Sprint list is unchecked. Internal setup shows two of three steps complete (testers and draft release); there is no active tester join link. Release validation has not been rerun to establish the remaining warning state.

The Education category, existing public support email and HTTPS website were saved. The sign-in, ads, government-affiliation and financial-feature declarations were saved. The developer selected **18 and over** for the first release, and the optional restriction on users Google identifies as minors was enabled; these saved choices are pending review. Short and full descriptions and the independent compass app icon were saved as a store-listing draft. The full description explicitly introduces the service as intended for adults aged 18 and over. Remaining visual assets and final review are still required.

The upload key was generated and its encrypted backup and separate password recovery were saved privately outside this repository. All 405 original bundle payload files were verified unchanged after signing, and the signed bundle passed JDK signature verification against the upload certificate. The actual public Play app-signing fingerprints are recorded in [play-signing-certificates.json](./play-signing-certificates.json). All three app-signing fingerprints were set in the production `ANDROID_APP_CERT_SHA256` configuration on Vercel; that configuration is **not live until a new deployment uses the asset-links route**.

The live frontend and backend have not been updated to this branch. Google Cloud Console returned HTTP 403 in the available browser, so the existing backend's deployment and persistence configuration could not be inspected. Keep the release as a draft until deployment, live privacy/reporting behavior, final audience/data declarations, store assets and device testing are resolved. Play Console requires a closed test with at least 12 opted-in testers for 14 continuous days before applying for production access.

Vercel preview builds intentionally have no working AI or backend: `frontend/vercel.json` sets `BACKEND_URL=https://ul-navigator-preview.invalid` and `NEXT_PUBLIC_API_URL=/backend` only when `VERCEL_ENV=preview`. Production and development builds retain their existing environment settings. These previews support isolated UI inspection; they do not establish that chat, reporting or other backend features work. Production deployment remains blocked by the Google Cloud Console HTTP 403 above.

## Listing fields

| Field | Prepared value |
|---|---|
| App name | UL Navigator AI |
| Android package | `com.jemmziray.ulnavigatorai` |
| Default listing language | English (United Kingdom), `en-GB` |
| Type / price | App / Free |
| Suggested category | Education |
| Developer | John Mziray |
| Public support / privacy contact | `jem.mziray@gmail.com` |
| Website | <https://ul-navigator-ai.vercel.app/> |
| Privacy policy | <https://ul-navigator-ai.vercel.app/privacy> |

The contact address was verified in Play Console's **Details shown as part of your Play developer profile → Developer email address**. It is an existing public developer contact, not an address inferred solely from account sign-in.

### Short description

77 characters, within the 80-character field limit:

> Explore UL courses, plan your semester and ask AI with official source links.

### Full description

UL Navigator AI is an independent companion for adults aged 18 and over exploring study and student life at the University of Limerick.

ASK QUESTIONS WITH SOURCES

Ask about programmes, modules and student services. Answers link to relevant public UL sources so you can check the details. When reliable information is missing, the app makes that gap clear.

EXPLORE COURSES AND MODULES

Find and compare courses, browse published module lists by year and semester, and open available module descriptions. Follow links to the original university information.

PLAN YOUR SEMESTER

Choose modules, track your study progress and add your own deadlines. Keep a plan in your browser, export a backup or save open deadlines as a calendar file. Calendar exports are snapshots; they do not automatically sync or create reminders.

UNDERSTAND YOUR GRADES

Use the QCA calculator and Grade Target Planner to explore outcomes from the credits and grades you enter. These are indicative calculations; programme rules can affect official results.

CHECK PUBLISHED EXAM INFORMATION

Look up public module exam information with links to the source timetable. The app does not access your student account, personal timetable, seat allocation or accommodations.

USE IT YOUR WAY

No account is required. Confirm that you are 18 or over before accessing the app; no birth date or identity document is requested. This is self-confirmation, not age verification. Save course shortlists on your device, use light or dark mode, delete conversations from live chat history and report inappropriate answers inside the app. An internet connection is needed for AI answers and live information. Browser-saved plans and shortlists do not automatically sync across devices.

AN INDEPENDENT SERVICE

UL Navigator AI is not an official University of Limerick service and is not endorsed by the university. Source coverage is incomplete, information can change and AI answers can be wrong. Confirm important academic, registration, fee or immigration decisions with the relevant UL office.

## What this source change prepares

The established product features are documented in the [main README](../../README.md), [My semester](../my-semester.md), [course finder](../course-finder.md), [grade planner](../grade-planner-and-guidance.md) and [exam grounding](../exam-grounding.md).

The first-release audience change adds a shared client boundary: app pages, including direct `/chat?q=…` and saved-history links, wait for a local affirmative 18+ choice before their client UI mounts. About and Privacy remain publicly accessible. Selecting under 18 keeps the app blocked, and Privacy offers a reset that only removes the age-choice flag. The flag contains the choice under a versioned key, with no birth date, identity document or timestamp. It is not sent to the backend or Gemini. If browser storage is blocked, the user can explicitly continue for the current page visit after confirming; a reload can require confirmation again.

The chat request helper also checks the local choice immediately before fetching either streaming or synchronous chat. This is a client safeguard, not server-side age verification: the existing public backend contract is unchanged, and a person can bypass a browser-only choice. Server Components may still execute server-side; this boundary specifically prevents the existing client chat/history effects from running before confirmation. These source changes, the store audience declaration and the optional Play restriction do not by themselves establish that the actual audience satisfies Gemini's terms. The updated frontend has not been deployed.

The release-readiness changes add a clear **Report answer** action, acknowledgement only after successful storage, retryable failures, and reporting when an answer has no saved conversation ID. For an existing answer, the backend checks the browser's ownership identifier and records the server's answer text. Reports appear with their reason, optional note and expandable answer in the protected administration **Reported answers** view, with pagination independent of ordinary ratings.

`content_reports` is a new table created through the normal application startup; existing tables do not need a column migration. Reports keep an answer copy for safety review even after the original conversation is deleted. The retention job removes reports once they reach the configured retention period. It also removes old ordinary feedback and orphan feedback whose message no longer exists. Deleting a conversation removes its ordinary ratings. The privacy policy explains these distinctions.

The privacy policy also distinguishes the browser-only **Grade Target Planner** from the **QCA calculator on Tools**, which sends entered module codes, credits, grades and inclusion choices to the server for calculation. The calculator does not persist these inputs in the application database or pass them to Gemini. Chat questions, answers, identifiers, quality logs and submitted reports are different data flows; **do not declare that this app collects no data**.

Knowledge Explorer and online tool searches also send search/filter values to the API. The application records request paths, status and duration; deployment access logs may additionally retain request URLs containing search terms. The privacy policy explains that operational records are separate from chat history. Verify production access logging, error reporting and retention before describing search or calculator inputs as ephemeral in the Data safety form. Local processing in the Grade Target Planner, semester workspace and course shortlist remains a separate data flow.

## Concrete release work still to verify

| Item | Required evidence before claiming it is complete |
|---|---|
| Hosted frontend and API | Deploy the reviewed frontend and backend together, then verify the live reporting endpoint, protected review view, deletion, privacy page and source-backed answers. A local build or repository commit does not update the live service. |
| Retention configuration | Confirm the deployed `RETENTION_DAYS` value and cleanup operation. The source default is 90 days; it is not proof of the deployed value. No fixed duration has been invented in the public policy. |
| Operational logging and Data safety | Verify production access-log contents and retention, any enabled `SENTRY_DSN` or other error reporting, and provider processing settings. Account for search terms, browser identifiers and diagnostics as applicable. A calculation that does not write to the application database is not proof that its inputs are processed only in memory throughout the deployed service. |
| Gemini audience | The developer selected 18+ for the first release; the Console target audience and optional Google-identified-minor restriction are saved, pending review. The source now requires local adult self-confirmation before client app access and AI requests, with no DOB collection. Deploy and test this behavior, then assess whether the actual audience satisfies Gemini's restriction on clients directed towards or likely to be accessed by under-18s. A self-confirmation and store restriction do not verify age or independently prove compliance. |
| Gemini billing for EEA, UK and Switzerland | The Gemini API terms require Paid Services when making API clients available to users in these regions. For Gemini API, verify that the production API key belongs to a Cloud project associated with an active billing account. The presence of an API key alone is insufficient evidence; the deployed billing configuration remains unverified. |
| Developer review | The developer must actually monitor content reports and use relevant reports to improve filtering/moderation. A stored report does not automatically remove an answer or imply a response deadline. |
| Signing | Retain the real upload keystore and recovery material securely outside source control. Record the actual Play app-signing SHA-256 fingerprint; it may differ from the upload certificate. |
| Domain verification | Configure the genuine certificate fingerprint(s) for `com.jemmziray.ulnavigatorai` at the production origin's `/.well-known/assetlinks.json`. An empty statement list or a placeholder cannot establish trust. Confirm public HTTPS 200 JSON with no redirect. |
| Android bundle | Inspect the generated AAB, application ID, version, permissions, target SDK and signing evidence. A successful Next.js build only verifies the web build. |
| Android experience | Install the actual Play internal-test build and check verified full-screen launch, initial 18+ confirmation, under-18 blocking, Privacy/About access and age reset, first launch/network failure, keyboard and back navigation, external source links, streamed replies, reporting, chat deletion, semester backup/restore and calendar/CSV downloads. Desktop viewport tests alone do not establish this. |
| Store assets | Use the independent compass identity and real Android screenshots. Do not use the university logo as the app's launcher identity or imply endorsement. |
| Console declarations | The developer approved the creation declarations, and the saved declarations and audience choices above are recorded as Console progress. No release has been rolled out. Complete remaining app-content answers from the deployed implementation, including its AI and data handling. |

At preparation time, the new policy/reporting code is source work, not a claim about the deployed service. A draft listing can be prepared before the Android bundle exists; it is not a published application.

## Verification notes

Backend tests in `tests/test_feedback.py` cover accepted reports, rejected cross-browser and non-assistant references, validation, storage failures, protected review, deletion and retention. The frontend spec in `frontend/e2e/chat-feedback.spec.ts` covers acknowledgement timing, retry after failure and reporting without a stored message ID. That browser spec has been prepared but **has not been executed in this session**. Record actual test/build outcomes in the pull request rather than treating test source as a passing result.

`frontend/tests/adult-access.test.mjs` exercises exact choice parsing, absent or denied storage, persistence, under-18 blocking, reset preserving unrelated local data, cross-tab refresh and the actual guarded fetch helper. Seven tests passed locally, including zero outgoing AI requests before confirmation and after reset, and an unchanged chat payload after confirmation. The frontend TypeScript check also passed. `frontend/e2e/adult-access.spec.ts` covers direct question/history links, keyboard confirmation, reload, public information pages and storage failure; it is prepared but **has not been executed in this session**. Existing workflow specs explicitly seed adult confirmation so they continue testing their original workflows.

## Primary references

- [Google Play: AI-generated content](https://support.google.com/googleplay/android-developer/answer/13985936?hl=en-GB) — in-app reporting to the developer and use of reports for moderation.
- [Google Play: User Data](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en) — accessible privacy policy, contact/inquiries, accurate data handling and retention/deletion policy.
- [Google Play: Data safety guidance](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en) — off-device collection, ephemeral processing, service-provider transfers and required/optional collection.
- [Gemini API Additional Terms of Service](https://aistudio.google.com/docs/terms) — effective 23 March 2026; under-18 API-client restriction and Paid Services requirement for clients available to EEA, UK and Swiss users, including the active Cloud Billing definition.
- [Chrome: Trusted Web Activities](https://developer.chrome.com/docs/android/trusted-web-activity/) — browser-hosted app model.
- [Bubblewrap CLI](https://github.com/GoogleChromeLabs/bubblewrap/tree/main/packages/cli) — reproducible Android project and bundle generation.
