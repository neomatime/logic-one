# Route map

| Route | Page |
|---|---|
| `/` | Sign-in landing (demo session) |
| `/overview` | Employee dashboard |
| `/my-work` | My Work (`?tab=planner|log|achievements|history`) |
| `/documents` | Document repository (`?view=recent|favourites|shared|recycle`, `?doc=` opens a document) |
| `/documents/edit/[documentId]` | Edit a Word or Excel document (Word/Excel for the web with Microsoft 365; demo editor until then) |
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
| `/settings/[section]` | `people`, `structure` (organogram editor), `branding` (organisation logos), `learning`, `performance`, `compliance`, `notifications`, `integrations`, `security` |


### Explore Organisation (`(explore)` layout, public shell — no Workspace guard)

| Route | Page |
|---|---|
| `/explore` | Overview |
| `/explore/story` | Our Story |
| `/explore/people` | Our People: organisational structure (organogram) and directory |
| `/explore/people/roles/[roleId]` | Position profile for a department head (`<departmentId>-head`) or position |
| `/explore/people/[profileId]` | Profile detail (`me` resolves to the signed-in employee's profile) |
| `/explore/life` | Life at the Organisation |
| `/explore/careers` | Careers listing |
| `/explore/careers/[jobId]` | Vacancy detail and apply |
| `/explore/news` | News & Updates |
| `/explore/news/[articleId]` | Article |
| `/explore/awards` | Awards: voting open, nominations open, winners (drafts and archive for award administrators) |
| `/explore/awards/[awardId]` | Award detail: nomination portal, ballot, winner, and administrator tools |
| `/explore/shop` | Shop catalogue (employee section by default) |
| `/explore/shop/[productId]` | Product detail |
| `/explore/shop/cart` | Cart, demo checkout and demo order history |

Every platform route sits inside the `(platform)` layout (app shell, auth guard) with shared loading and error
boundaries; My Work and Team Performance also define their own.
