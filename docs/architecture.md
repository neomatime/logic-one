# Architecture

## Layers

```
src/app/(auth|platform)/…/page.tsx     thin route files (metadata, params, Suspense)
        ↓
src/features/<module>/components        feature UI (pages, dialogs, tables)
src/features/<module>/services          pure business rules (tested)
src/features/<module>/hooks             composed queries for a feature
        ↓
src/hooks/use-data.ts                   TanStack Query hooks + useAppMutation (toasts, invalidation)
        ↓
src/lib/api/contracts                   repository interfaces (the backend boundary)
src/lib/repositories/index.ts           composition root: contracts → adapters
        ↓
src/lib/api/mock-adapters               IndexedDB-backed implementations, simulated latency/failures, audit
src/data/seeds                          deterministic demo data, relative to "today"
```

Shared UI lives in `src/components` (`ui/` primitives, `common/` building blocks, `charts/`, `layout/`,
`animations/`). Global interface state uses Zustand (`src/stores`): session (demo), theme, and UI preferences.

## Repositories

| Contract | Purpose |
|---|---|
| `DocumentsRepository` | Folders, documents, versions, blobs, recycle bin |
| `LearningRepository` | Courses, modules, lessons, assessments, progress, sessions, certifications |
| `ComplianceRepository` | Policies/versions, acknowledgements, declarations, obligations, assessments, incidents |
| `PerformanceRepository` | Reviews, development plans, external training, funding, snapshots, saved reports |
| `KpiRepository` | Digital KPI agreements and their lifecycle, templates |
| `WorkRepository` | My Work tasks, log entries, achievements, KPI links, attachments, corrections |
| `EvidenceRepository` | Agreement evidence (privacy-filtered) and annual review drafts |
| `TeamRepository` | Team snapshot, capacity, availability, manager workload actions, support actions |
| `OrganisationRepository`, `SystemRepository` | Settings, people, roles, notifications, audit, demo reset |

The acting user is implicit (the demo session sets it). A real backend must derive it from the access token.

## Derived figures

Dashboards never store totals. Every figure is computed from records:

* Compliance score — share of obligations completed or not yet overdue (`features/compliance/services`).
* Learning completion — completed vs assigned courses (`features/learning/services`).
* Performance indicators — from **signed KPI agreements** (`features/kpis/services/kpi-logic.ts →
  performanceIndicators`). Completed agreements contribute the manager's final ratings.
* Capacity — `Estimated Assigned Work / Available Capacity × 100`, where available capacity = scheduled hours −
  approved leave − known commitments. Missing capacity or mostly-unestimated work → *Capacity Unknown*
  (`features/performance/team/services/capacity.ts`).
* Annual review — deterministic aggregation of signed objectives, linked work, achievements, deliverables and
  challenges (`features/my-work/services/work-logic.ts → buildAnnualReview`). No AI, no ratings.

## Record integrity

* KPI agreements are locked once signed; changes go through amendment requests that issue a new version.
* Work records linked to a completed agreement or submitted annual review are locked: edits are refused and
  corrections are appended with timestamps. Every edit stores a revision snapshot.
* Manager actions on team work (assign, reprioritise, reassign, withdraw) are limited to manager-assigned
  commitments, notify the employee, and are logged as support actions and work audit events.
