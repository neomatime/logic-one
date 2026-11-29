# LOGIC ONE

HIMARK's knowledge, learning, compliance and performance platform — **frontend prototype**.

> Status: DRAFT — REQUIRES APPROVAL. This is a fully interactive frontend with mock data. There is no backend, no real
> authentication, no email delivery and no production file storage. See *Agent boundaries* in `CLAUDE.md`.

## Quick start

Requirements: Node.js 20+ and pnpm 9+.

```bash
pnpm install
pnpm dev            # http://localhost:3000
```

Open the app, choose **Sign in with Microsoft** and continue with the demo account. This is a clearly labelled
local demo session: the prototype never contacts Microsoft and never asks for a password.

| Command | Purpose |
|---|---|
| `pnpm dev` | Development server |
| `pnpm build` / `pnpm start` | Production build / serve |
| `pnpm typecheck` | TypeScript (strict) |
| `pnpm lint` | ESLint (Next.js + TypeScript rules) |
| `pnpm test` | Vitest unit and integration tests |
| `pnpm test:e2e` | Playwright workflows and axe accessibility checks (run `pnpm build` and `pnpm exec playwright install chromium` first) |
| `pnpm verify` | typecheck + lint + unit tests |

## Demo mode

* **Demo accounts:** choose a fictional account on the sign-in page (default John Mathebula, Head of Operations,
  who manages the demo team). The role comes from the account record and is shown read-only in the profile menu;
  administrators change roles in Settings. Roles drive *conditional UI only* — they are not a security control.
* **Profile menu:** employee details, *Switch experience* (Workspace / Explore Organisation), My Profile and Sign Out.
* **Two-party workflows** (KPI signatures, final acknowledgements) offer clearly labelled “Demo: … as {person}”
  controls so one person can walk through both sides. Signatures are *demo attestations* (identity, intent,
  timestamp, version) and are not legally verified electronic signatures.
* **Persistence:** records live in the browser's IndexedDB; small uploaded files are stored as blobs (≤ 15 MB, larger
  files are recorded as metadata only). Harmless preferences (theme, sidebar, table views) use localStorage.
* **Reset:** Settings → General → *Reset demo data* restores every seeded record.
* **Network simulation (development builds):** Settings → General lets you add latency or a failure rate to exercise
  loading, error and retry states.

## Modules

| Module | Highlights |
|---|---|
| Overview | Greeting, module cards, Continue Learning, My Performance, My Compliance, Quick Links |
| My Work | Planner (Today / Week / Month as date filters over one task set), quick add, blockers, carry forward, Work Log, Achievements, Work History with corrections and revision history |
| Documents | Folders and subfolders, upload (multi-file), preview (PDF/image/text), edit Word and Excel in the browser (Microsoft 365 ready; demo editor until connected), Convert to PDF, versions, favourites, recent, shared, move, rename, Recycle Bin with restore/purge |
| Learning | My Learning, Library, course pages with locked modules, module quizzes, a limited-attempt final test, competence validity and status rosters, authoring (courses/modules/lessons/questions), assignments, certifications, training calendar |
| Compliance | Obligations, policies with versioned acknowledgement, anniversary-based annual declarations, assessments, incidents, reports with CSV export |
| Performance | Overview, Learning, Compliance, Individual Development (external training, budget, funding requests), **Team Performance** (capacity and delivery), Reports |
| KPIs | Digital agreements: create → employee sign → manager countersign → progress → quarterly reviews → self/final assessment → acknowledgement (with disagreement) → completion; linked work, Performance Evidence and an Annual Review draft |
| Explore Organisation | Separate corporate experience at `/explore`: Overview, Our Story, Our People (organogram with photos for the CEO, executives, divisional MD, department heads and their teams, editable in Settings → Organisation Structure; directory; profiles showing role, manager and team), Life at the Organisation, Careers (apply, HR CRUD), News & Updates, Awards (organisation-defined awards, nomination portal with admin review, private one-person-one-vote ballot, winner announcements on profiles), Shop (variants, stock, ZAR, employee pricing, cart, demo checkout and order history). Driven by typed organisation configuration with public / employee / admin visibility |
| Settings | Organisation, branding (logo uploads for Explore) (accent colour, light/dark), people & roles, permissions matrix, learning/performance/compliance/KPI configuration, notifications, integrations (planned), audit log |

## Architecture in one paragraph

Pages under `src/app` are thin. Feature components in `src/features/*` read data through hooks in
`src/hooks/use-data.ts` (TanStack Query), which call **repository contracts** in `src/lib/api/contracts`. The
composition root `src/lib/repositories/index.ts` wires those contracts to IndexedDB **mock adapters** in
`src/lib/api/mock-adapters`. Business rules that drive figures (compliance scores, capacity, KPI scores, evidence
aggregation) are pure functions in `features/*/services` and are unit-tested. To connect a backend, implement the
same contracts with HTTP adapters and swap them in the composition root — UI code does not change.

More detail: [`docs/architecture.md`](docs/architecture.md), [`docs/design-system.md`](docs/design-system.md),
[`docs/route-map.md`](docs/route-map.md), [`docs/crud-matrix.md`](docs/crud-matrix.md),
[`docs/backend-integration.md`](docs/backend-integration.md).

## Not implemented (by design, this phase)

Microsoft Entra ID sign-in, server-side authorisation, document storage and Office previews, email/Teams
notifications and scheduled reminders, HiVE/Microsoft 365/HR integrations, document generation (Generate is shown as
*Coming Later*), legally binding e-signatures, payment processing for the Explore shop, an applicant tracking
system for job applications, and multi-organisation tenant isolation.
