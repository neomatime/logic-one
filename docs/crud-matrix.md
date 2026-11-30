# CRUD matrix

| Entity | Create | Read | Update | Delete / archive |
|---|---|---|---|---|
| Folder | New Folder | Browse, breadcrumb | Rename, move | Recycle Bin → restore / purge (confirm) |
| Document | Upload (multi) | List/grid, search, filters, preview | Rename & metadata, move, new version, favourite (optimistic) | Recycle Bin (undo) → restore / purge |
| Course | New Course (draft) | Library, course page | Edit, publish, archive/restore | Archive (progress kept) |
| Module / Lesson | Add | Course contents | Rename, edit, reorder, publish | Remove module (no published lessons) / draft lesson |
| Course competence settings | Set when creating a course | Course status and learner banner | Required, pass mark, final-test attempts, validity | Turn off for future completions; existing records kept |
| Module quiz / Question | Add quiz to a module | Learner checkpoint | Pass mark, 2–5 options, one correct answer, explanation | Remove quiz or question |
| Final test / Question | Created when competence is required | Learner final test | Pass mark, attempt limit, 2–5 options, one correct answer, explanation | Remove draft questions; published test retained |
| Competence record | Created on learning activity | Learner banner, course roster, team performance | Award, expire or re-qualify through append-only history | Never deleted |
| Extra competence attempts | Grant 1–5 with reason (`learning.author`, HR and system admins for anyone; managers with `learning.assign` for their reports only) | Roster attempts and competence history | Adds to allowance and returns learner to In progress | Never deleted; audited |
| Assignment | Assign course | My Learning | — | Remove optional assignment |
| Training session | Schedule | Calendar | Edit, register/unregister | Cancel (confirm) |
| Certification | Add external | Certifications | Edit | Delete external (internal kept) |
| Policy | New (draft) | Policies, modal | Metadata, publish version | Archive (acknowledgements kept) |
| Acknowledgement | Acknowledge (explicit intent) | Policy modal, reports | — | Never deleted |
| Declaration | Request (anniversary default) | Obligations | Submit (with disclosures) | Never deleted |
| Obligation | New Compliance Item | Overview, obligations | Edit/reassign, status (tasks) | Withdraw with reason (audited); completed evidence kept |
| Compliance assessment | Schedule | Assessments | Update status/score | Cancel (completed kept) |
| Incident | Report | Incidents | Update status | — |
| Development plan | Create | Learning & Performance, Individual Development | Goals, stage | Archive / delete draft |
| External training | Add | Individual Development | Progress, milestones | Withdraw / delete planned |
| Funding request | Draft / submit | My Requests | Edit draft, submit | Withdraw / delete draft |
| Saved report | Generate | Reports | Star, regenerate | Remove |
| KPI agreement | Create (team) | My/Team/Approvals/History | Edit draft, amend (new version), sign, progress, reviews, assessments | Delete never-sent draft / withdraw unsigned / archive completed |
| KPI template | Settings | Agreement form | Edit (weights = 100%) | Delete |
| Task (My Work) | Quick add / form | Today, Week, Month | Status (optimistic), edit, reschedule, blocker, estimate | Delete (unlocked) |
| Work log entry | Log work | Log, history, evidence | Edit (revision kept) | Delete (unlocked) |
| Achievement | Record | Achievements, evidence | Edit (revision kept) | Delete (unlocked) |
| Correction | Add | Record history | — | Append-only |
| KPI link | Link to KPI / Link work | Linked work, evidence | Change links | Unlink (not for completed reviews) |
| Attachment | File / link | Chips, evidence | — | Remove (unlocked) |
| Annual review | Generate draft | Evidence page | Comments, omitted evidence, regenerate | Submit → immutable snapshot |
| Manager commitment | Assign | Team Performance | Reprioritise, reassign (notified, audited) | Withdraw with reason |
| Support action | Record | Team Performance, member page | Resolve | Delete own (reassign/reprioritise records kept) |
| Capacity / leave | Edit capacity, add period | Member page | Save profile | Remove period |
| User / Role / Department | Add | Settings | Edit, permissions | Deactivate / delete empty department |
| Organisation settings | — | Settings | Save | — |
| Organisation story | — | Overview, Our Story | Edit story (content admins) | — |
| Organisation structure (organogram) | Settings → Organisation Structure (starts from a template) | Our People, role pages, Settings preview | Every box, list and caption; add, reorder and remove executives, departments, divisions and commercial models; link the CEO, executives, divisional managing directors and department heads to profiles, choose each head's team; add, reorder and remove positions with a holder, purpose and responsibilities; set the head role's purpose, responsibilities and reporting executive (`explore.configure`) | Hide from Our People |
| People profile (Explore) | Add profile | Directory, profile page | Edit (admins); own bio/expertise/public visibility (employee) | Draft / publish / archive / restore |
| Culture item | New item | Life at the Organisation | Edit, gallery, audience | Draft / publish / archive / restore |
| Vacancy | New vacancy (HR) | Careers, detail | Edit, audience (public/internal) | Draft / publish / close / archive / restore |
| Job application | Apply (demo) | — (stored locally) | — | — |
| News article | New article | News, article page | Edit, featured, audience | Draft / publish / archive / restore |
| Product | New product (shop admin) | Shop, detail | Edit, variants and stock, employee price | Draft / publish / archive / restore |
| Cart line | Add to cart | Cart | Quantity | Remove |
| Demo order | Place demo order | Order history | — | — (no payment taken) |
| Award | New award (`explore.awards`) | Awards, award page | Edit details; stages: draft → nominations → voting → announced; archive / restore | Archive |
| Nomination | Nomination portal on the award page (signed-in employees, not for yourself) | Own nominations (employee); all (award administrators) | Approve / decline (award administrators) | — |
| Vote | Ballot on the award page (one per employee per award, not for yourself) | Own choice only; anonymous totals for award administrators | Change vote while voting is open | — |
| Organisation logos | Settings → Branding (`explore.configure`) | Explore header, footer, organogram, icon band | Replace wordmark, dark wordmark, icon; icon recolouring | Remove / restore defaults |
| Word / Excel content | — | Edit in Word / Excel (documents with `documents.manage`) | Edit in the browser; saving adds a document version (Microsoft 365 saves automatically) | Discard unsaved changes |
| PDF conversion | Convert to PDF (Word and Excel documents) | Creates "<name>.pdf" next to the original | — | Normal document actions |
