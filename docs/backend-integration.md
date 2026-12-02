# Backend integration boundaries

The prototype enforces rules in mock adapters so the UI behaves realistically. **None of this is security.** The
backend must enforce every rule below server-side.

## Authentication

Replace the demo session (`src/stores/session-store.ts`) with Microsoft Entra ID. The acting user must come from
the access token; repository methods intentionally take no `actorId` argument.

## Authorisation (server-side requirements)

| Area | Rule |
|---|---|
| Roles | Permission checks in the UI (`usePermissions`) are hints. The API must check roles/permissions on every call. |
| My Work | Only the owner can create/edit/delete their tasks, entries, achievements, links and attachments. Personal notes are never returned to anyone else. |
| Evidence | Managers may read only records linked to their report's agreement, plus documented blockers and escalations, and submitted annual reviews. |
| Team Performance | Managers see only their reporting line (HR/admins per policy). Managers may change only commitments they assigned; every change notifies the employee and is audited. |
| KPIs | Employee and manager actions are restricted to the named parties; signed versions are immutable; amendments create versions; completed records and acknowledgements are never deleted. |
| Course competence | The API enforces module unlock order and final-test attempt limits. Competence records are scoped like the prototype: `learning.author`, `people.manage` (HR) and `settings.manage` (system admin) holders see and grant extra attempts for everyone; holders of only `learning.assign` (managers) see and grant only for users whose `managerId` is them; learners see their own records. Final-test responses never include correct answers or explanations before a pass. The prototype's `listAssessments` currently sends every final-test question with its answer (`correctIndex`) and explanation to the client; the API must strip these from final tests until the learner has passed, and a submitted attempt must return only per-question correctness (right or wrong), not the correct option. Competence history is append-only, and every extra-attempt grant records the actor, amount and reason. A scheduled server process expires competence, sends the 30-day and expiry reminders, resets the re-qualification attempt allowance and reopens linked obligations. |
| Compliance | Completed acknowledgements/declarations are evidence and must not be deleted; withdrawals require a reason and an audit entry. |
| Locking | Records linked to completed agreements or submitted reviews reject edits; corrections are append-only. |

### Explore Organisation

Explore is a separate experience at `/explore`. Visitors may be anonymous, so every rule below must be enforced by
the API, not by hiding UI.

| Area | Rule |
|---|---|
| Audiences | Each item is `public` or `employees`; section visibility comes from organisation configuration. Anonymous requests receive only published, public items. |
| Admin | `explore.content` (story, people, culture, news), `explore.careers` (vacancies, applications), `explore.shop` (products) and `explore.configure` (organisation configuration). Drafts and archived items are returned only to holders of the matching permission. |
| People | Profiles are curated copies of approved fields only — never HR records, ratings, KPI evidence or personal contact details. The optional LinkedIn link must be validated server-side as a `linkedin.com/in/…` profile URL. Employees may edit their own bio, expertise and public visibility. `visibleToPublic` must be enforced server-side. |
| Organogram | Roles and structure come from configuration. Names and photos come only from directory profiles linked to a role (CEO, executives, divisional MDs, department heads and their teams) and only when the viewer may see that profile. Reporting lines must be checked server-side. |
| Careers | Applications are personal data: store them in an ATS or HR system with consent and retention rules. The demo stores them locally only. |
| Shop | Employee pricing and employee-only items are never sent to anonymous visitors. Checkout must hand off to an approved payment provider; prices, stock and totals are recalculated server-side. No custom payment engine. |
| Workspace | Anonymous visitors must never reach Workspace routes or APIs. |
| Awards | `explore.awards` holders create awards, change stages, review nominations, see totals and announce winners. Nominating and voting need an authenticated employee; nobody may nominate or vote for themselves; only approved nominees are votable; one vote per employee per award (enforced with a unique constraint). Individual votes and nominator identities are never returned to other employees; administrators see anonymous totals. |
| Branding | Logo uploads need `explore.configure`. Store files in object storage, validate type and size server-side, and serve SVG only as images (never inline), so embedded scripts cannot run. |
| Multi-organisation | Every record carries `orgId`. Tenant isolation (per-organisation data partitioning and authorisation) is a backend responsibility and is **not** provided by this prototype. |

### My Journey

My Journey (`/my-journey`, `JourneyRepository` in `src/lib/api/contracts/journey.ts`) is an employee's own growth
workspace. It replaced My Work; the planner, work log and history moved unchanged to KPIs → Work & evidence
(`/kpis/work`), and `/my-work` redirects there (achievements → My Journey).

| Area | Rule |
|---|---|
| Ownership | Vision, roadmap, milestones, focus items, development areas and portfolio entries are readable and writable only by their owner. Every write re-checks `userId` against the token. |
| Sharing | Private by default. `JourneyProfile.sharing` controls what the employee's **direct manager** may read through `getShared` (vision, roadmap, portfolio, self-recorded achievements). Nobody else may read them. Log sharing changes. |
| Not a score | No My Journey data may feed ratings, KPI scores or rankings. Roadmap progress is the employee's own measure. |
| Skill levels | Five-step scale (Awareness → Expert). Employees can only set `self-assessed`; `manager-confirmed` needs the manager, `certified` needs a certificate record. Changing the current level resets the basis to `self-assessed`. |
| Role history | `EmploymentRecord` comes from the HR system and is read-only to employees. |
| Evidence | Store uploads in object storage with type/size validation (PDF, images, Word, Excel, text; 10 MB) and owner-only access unless the portfolio is shared. |
| Reuse, not copies | Achievements are the same `WorkAchievement` records KPIs use as evidence (with a `category`). Qualifications come from Learning certifications, course competence and Individual development; recognition from Awards and from KPI objectives rated 4–5 in completed agreements. Never store copies of these. |

### Intelligence Hub

The Hub (`/intelligence`, `IntelligenceRepository` in `src/lib/api/contracts/intelligence.ts`) is a separate
workspace like Explore, opened from the app launcher. It is a reading and analysis layer: systems of record stay
authoritative.

| Area | Rule |
|---|---|
| Who | Only holders of `intelligence.access` (executives and administrators; by default the System Administrator role) may call any Hub endpoint. Everyone else gets 403 — not an empty page. |
| Sensitivity | Every dashboard, report, dataset, metric and insight is `general`, `finance` (needs `intelligence.finance`) or `workforce` (needs `intelligence.workforce`). Filter server-side; never send restricted figures to the browser (the mock blanks them). |
| Changes | `intelligence.publish` publishes reports and records/reviews insights; `intelligence.data` manages datasets, sources, schedules, embeds and Hub configuration. Audit every change. |
| Sharing & schedules | Validate each recipient's access when sharing and again at every scheduled run; skip anyone who has lost it. The prototype delivers in-app only and never sends email. |
| Sources | Credentials are stored and used only by the backend integration service; the API never returns them. Finance, HR, procurement, CRM, project (HiVE) and telematics sources are simulated in the prototype and labelled as such. LOGIC ONE modules are read live, as aggregates only — no individual records, ratings or My Journey content. |
| Uploads | Report files and CSV imports: validate type and size server-side, store in object storage, scan before use. Excel import needs a server-side parser (the prototype asks for CSV). |
| Embeds | Only Power BI links on `*.powerbi.com`; Power BI enforces its own access as well. |
| Figures | Every number comes from one calculation layer (`src/lib/intelligence/metrics.ts`): operating profit = revenue − expenditure, changes are calculated, data quality is measured from the rows (completeness, type validity, freshness). Rule-based insights state their rule and evidence; AI suggestions must be labelled and unverified until reviewed. |

## Microsoft 365 document editing

The front-end is built against `OfficeRepository` (`src/lib/api/contracts/office.ts`). Today the mock adapter runs a
demo editor; connecting Microsoft 365 means implementing the same contract server-side. No UI changes are needed.

1. **Storage.** Keep documents in SharePoint document libraries (one site per organisation or per area). Each
   `DocumentRecord` stores the SharePoint `driveId` and `itemId`; versions come from SharePoint version history.
2. **Sign-in.** Users sign in with Microsoft Entra ID. The API calls Microsoft Graph on behalf of the user
   (delegated permissions `Files.ReadWrite.All` and `Sites.ReadWrite.All`, admin-consented), so SharePoint
   permissions are enforced as well as LOGIC ONE's `documents.manage`.
3. **Open for editing.** `openForEditing` returns `{ mode: "microsoft365", editUrl }`. Get the URL from the drive
   item's `webUrl` with `?action=edit` (or a WOPI / Office for the web embed URL if you host through a WOPI
   host). The editor page embeds it full-screen; Word or Excel for the web saves changes back to SharePoint
   automatically and supports co-authoring. `saveEdit` is not used in this mode.
4. **Allow embedding.** Add the LOGIC ONE origin to the tenant's allowed framing and set the LOGIC ONE
   Content-Security-Policy `frame-src` to the SharePoint host (e.g. `https://<tenant>.sharepoint.com`).
5. **Convert to PDF.** `convertToPdf` downloads
   `GET /drives/{drive-id}/items/{item-id}/content?format=pdf` and uploads the result next to the original as
   `<name>.pdf` (adding a number if the name is taken). Conversion keeps the original layout.
6. **Licences.** Editing in the browser needs a Microsoft 365 licence that includes Office for the web. People
   without one can still preview and download.
7. **Audit.** Record `document.edited` and `document.converted` events server-side, as the demo does.

Demo limitations: the demo editor keeps simple formatting (headings, bold/italic/underline, lists) and plain cell
values (no formulas). It works on a demo copy because seeded documents have no file content; the demo PDF is a
simplified rendering. Pasted and stored content is sanitised to remove scripts and event handlers.

## Privacy and accountability principles

No activity monitoring, presence tracking, task-count productivity scores, volume leaderboards or automatic
disciplinary flags. Capacity indicators are workload signals, not ratings. The Work Management & Accountability KPI
component is applied only when it is part of the signed agreement and is assessed by manager judgement.

## Integrations (planned)

* **HiVE:** source of truth for projects. Future sync should map HiVE tasks into `WorkItem` with an external id and
  avoid duplicating them; `TeamRepository`/`WorkRepository` are the seams.
  My Journey portfolio entries with `source: "hive"` are references to HiVE projects; today they are entered by hand
  and labelled "HiVE (simulated)". When connected, let employees pick a HiVE project (store its id, not a copy) and keep
  LOGIC ONE usable with other project tools.
* **Microsoft 365:** documents (SharePoint), calendar, Teams notifications; Office preview service.
* **HR system:** people, departments, employment dates (drive declaration due dates), leave (drives capacity).
* **Signatures:** if legally binding signatures are required, integrate a qualified e-signature provider; current
  attestations are labelled as demo.

## Data shapes

All domain types are in `src/types/domain.ts`. Collection names map to the brief's entities, e.g. `work_items →
workItems`, `work_entries → workEntries`, `work_achievements → workAchievements`, `work_kpi_links → workKpiLinks`,
`evidence_attachments → evidenceAttachments`, `work_audit_events → workAuditEvents`, `performance_snapshots →
annualReviews` (frozen review snapshots) and `snapshots` (historic metric points).
