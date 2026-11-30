import type { DocumentCategory, DocumentRecord, Folder } from "@/types/domain";
import { stamp, type SeedClock } from "../factories";
import { CURRENT_USER_ID } from "./people";

type FolderSpec = [id: string, name: string, parentId: string | null, team: string, description?: string];

const FOLDERS: FolderSpec[] = [
  ["f-policies", "Policies & SOPs", null, "Compliance", "Company-wide policies, standard operating procedures and related guidelines."],
  ["f-templates", "Templates", null, "People", "Approved templates for reports, reviews and client deliverables."],
  ["f-training", "Training Material", null, "People", "Supporting material for LOGIC ONE learning programmes."],
  ["f-compliance", "Compliance", null, "Compliance", "Registers, assessments and regulatory evidence."],
  ["f-hr", "HR & People", null, "People", "People policies, forms and employee resources."],
  ["f-operations", "Operations", null, "Operations", "Operational procedures, field workflows and reporting."],
  ["f-brand", "Brand & Company Assets", null, "Marketing", "Approved photographs, logos, brand guidelines and marketing media."],
  ["f-pol-company", "Company Policies", "f-policies", "Compliance"],
  ["f-pol-sops", "Operational SOPs", "f-policies", "Operations"],
  ["f-pol-hr", "HR Policies", "f-policies", "People"],
  ["f-pol-it", "IT & Security", "f-policies", "IT"],
  ["f-pol-hse", "Health & Safety", "f-policies", "Operations"],
  ["f-pol-gov", "Governance", "f-policies", "Governance"],
];

type DocSpec = [
  name: string,
  folderId: string,
  category: DocumentCategory,
  team: string,
  daysAgo: number,
  sizeKb: number,
  extras?: { favourite?: boolean; shared?: boolean; openedDaysAgo?: number; versions?: number; hour?: number },
];

const DOCS: DocSpec[] = [
  ["HIMARK Code of Conduct.pdf", "f-policies", "Policy", "Compliance", 0, 2458, { favourite: true, openedDaysAgo: 0, versions: 3, hour: 10 }],
  ["Information Security Policy.pdf", "f-policies", "Policy", "IT", 2, 3174, { favourite: true, openedDaysAgo: 1, versions: 2, hour: 16 }],
  ["Health and Safety Policy.pdf", "f-policies", "Policy", "Operations", 3, 2970, { versions: 2, hour: 9 }],
  ["Operational SOP - Incident Reporting.docx", "f-policies", "SOP", "Operations", 4, 412, { openedDaysAgo: 4, hour: 14 }],
  ["Change Management SOP.docx", "f-policies", "SOP", "IT", 6, 368, { hour: 11 }],
  ["Policy Register.xlsx", "f-policies", "Register", "Compliance", 8, 276, { shared: true, hour: 15 }],
  ["Policy & SOP Overview.pptx", "f-policies", "Reference", "Compliance", 9, 9113, { hour: 10 }],
  ["Document Control Procedure.pdf", "f-policies", "SOP", "Governance", 13, 1229, { hour: 14 }],
  ["Acceptable Use Policy.pdf", "f-pol-company", "Policy", "IT", 20, 845],
  ["Anti-Bribery and Corruption Policy.pdf", "f-pol-company", "Policy", "Compliance", 34, 1104],
  ["Gifts and Hospitality Policy.pdf", "f-pol-company", "Policy", "Compliance", 41, 690],
  ["Data Privacy Policy (POPIA).pdf", "f-pol-company", "Policy", "Compliance", 18, 1630, { favourite: true }],
  ["Field Visit SOP.docx", "f-pol-sops", "SOP", "Operations", 25, 298],
  ["Client Onboarding SOP.docx", "f-pol-sops", "SOP", "Consulting", 30, 352, { shared: true }],
  ["Leave Policy.pdf", "f-pol-hr", "Policy", "People", 60, 512],
  ["Remote Working Guideline.pdf", "f-pol-hr", "Reference", "People", 75, 404],
  ["Password and MFA Standard.pdf", "f-pol-it", "Policy", "IT", 15, 380],
  ["Site Safety Induction.pdf", "f-pol-hse", "Training", "Operations", 22, 4410],
  ["Board Charter.pdf", "f-pol-gov", "Reference", "Governance", 120, 980],
  ["Performance Review Template.xlsx", "f-templates", "Template", "People", 21, 188, { hour: 11 }],
  ["Client Status Report Template.docx", "f-templates", "Template", "Consulting", 44, 156],
  ["Project Charter Template.docx", "f-templates", "Template", "Operations", 52, 140, { shared: true }],
  ["LOGIC ONE User Training.pptx", "f-training", "Training", "People", 18, 12902, { openedDaysAgo: 2, hour: 9 }],
  ["UNISON Quick Reference.pdf", "f-training", "Training", "Consulting", 27, 1880],
  ["VESPER Field Workflow Guide.pdf", "f-training", "Training", "Operations", 33, 5240],
  ["Annual Declaration Form.docx", "f-compliance", "Form", "Compliance", 19, 232, { openedDaysAgo: 3, hour: 14 }],
  ["Risk Register.xlsx", "f-compliance", "Register", "Compliance", 5, 318, { favourite: true, shared: true }],
  ["Q3 Compliance Assessment Report.pdf", "f-compliance", "Reference", "Compliance", 58, 2240],
  ["Employee Handbook.pdf", "f-hr", "Reference", "People", 90, 3560, { shared: true }],
  ["External Training Request Form.docx", "f-hr", "Form", "People", 40, 120],
  ["Monthly HSE Report - October.xlsx", "f-operations", "Register", "Operations", 28, 410],
  ["Operations Dashboard Definitions.pdf", "f-operations", "Reference", "Operations", 64, 780],
];

const MIME: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

export function seedFolders(clock: SeedClock): Folder[] {
  return FOLDERS.map(([id, name, parentId, ownerTeam, description]) => ({
    id,
    name,
    parentId,
    ownerTeam,
    description,
    deletedAt: null,
    ...stamp(clock, 200),
  }));
}

export function seedDocuments(clock: SeedClock): DocumentRecord[] {
  return DOCS.map(([name, folderId, category, ownerTeam, daysAgo, sizeKb, extras = {}], index) => {
    const ext = name.split(".").pop() ?? "pdf";
    const versionCount = extras.versions ?? 1;
    const modified = clock.iso(-daysAgo, extras.hour ?? 10, (index * 7) % 60);
    const versions = Array.from({ length: versionCount }, (_, v) => ({
      id: `dv-${index}-${v + 1}`,
      version: v + 1,
      fileName: name,
      sizeBytes: Math.round(sizeKb * 1024 * (0.85 + v * 0.075)),
      mimeType: MIME[ext] ?? "application/octet-stream",
      uploadedAt: v === versionCount - 1 ? modified : clock.iso(-daysAgo - (versionCount - v) * 45),
      uploadedBy: CURRENT_USER_ID,
      note: v === 0 ? "Initial publication" : "Annual review update",
    }));
    return {
      id: `doc-${index + 1}`,
      name,
      folderId,
      category,
      ownerTeam,
      description: undefined,
      tags: [],
      versions,
      favourite: extras.favourite ?? false,
      sharedWithMe: extras.shared ?? false,
      lastOpenedAt: extras.openedDaysAgo !== undefined ? clock.iso(-extras.openedDaysAgo, 8) : null,
      deletedAt: null,
      createdAt: versions[0]?.uploadedAt ?? modified,
      updatedAt: modified,
    };
  });
}
