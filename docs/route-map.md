# Route map

| Route | Page |
|---|---|
| `/` | Sign-in landing (demo session) |
| `/overview` | Employee dashboard |
| `/my-work` | My Work (`?tab=planner|log|achievements|history`) |
| `/documents` | Document repository (`?view=recent|favourites|shared|recycle`, `?doc=` opens a document) |
| `/documents/[folderId]` | Folder contents |
| `/learning` | My Learning |
| `/learning/library` | Learning Library |
| `/learning/library/[courseId]` | Course, lessons and assessment (`?lesson=`) |
| `/learning/certifications` | Certifications |
| `/learning/calendar` | Training calendar |
| `/compliance` | Compliance overview |
| `/compliance/obligations` | Obligations and annual declaration |
| `/compliance/policies` | Policies & controls (`?policy=` opens a policy) |
| `/compliance/assessments` | Compliance assessments |
| `/compliance/incidents` | Incidents |
| `/compliance/reports` | Compliance reports |
| `/performance` | Performance overview |
| `/performance/learning` | Learning and Performance |
| `/performance/compliance` | Compliance Performance |
| `/performance/individual-development` | Individual Development |
| `/performance/team` | Team Performance (managers) |
| `/performance/team/[userId]` | Team member detail |
| `/performance/reports` | Performance reports |
| `/kpis` | My KPIs |
| `/kpis/team` | Team KPIs |
| `/kpis/approvals` | Approvals |
| `/kpis/history` | History |
| `/kpis/[agreementId]` | Agreement detail and lifecycle |
| `/kpis/[agreementId]/evidence` | Performance Evidence and Annual Review draft |
| `/generate` | Generate — Coming Later |
| `/settings` | General settings |
| `/settings/[section]` | `people`, `learning`, `performance`, `compliance`, `notifications`, `integrations`, `security` |

Every platform route sits inside the `(platform)` layout (app shell, auth guard) with shared loading and error
boundaries; My Work and Team Performance also define their own.
