import type { Department, Organisation, Role, User } from "@/types/domain";
import { stamp, type SeedClock } from "../factories";

export const CURRENT_USER_ID = "u-john";

export function seedRoles(clock: SeedClock): Role[] {
  const base = stamp(clock, 400);
  return [
    {
      id: "role-employee",
      key: "employee",
      name: "Employee",
      description: "Completes assigned learning, acknowledges policies and manages their own development records.",
      permissions: [],
      ...base,
    },
    {
      id: "role-manager",
      key: "manager",
      name: "Manager",
      description: "Views team performance, assigns learning and reviews development plans for direct reports.",
      permissions: ["learning.assign", "performance.manage-team", "performance.review", "kpi.manage-team"],
      ...base,
    },
    {
      id: "role-hr",
      key: "hr",
      name: "HR",
      description: "Manages people records, review cycles and external training funding.",
      permissions: ["people.manage", "performance.manage-team", "performance.review", "learning.assign", "kpi.oversee", "explore.careers", "explore.content", "explore.awards"],
      ...base,
    },
    {
      id: "role-compliance",
      key: "compliance-officer",
      name: "Compliance Officer",
      description: "Owns policies, declarations, obligations, assessments and incidents.",
      permissions: ["compliance.manage", "compliance.assign", "documents.manage", "audit.view"],
      ...base,
    },
    {
      id: "role-content",
      key: "content-admin",
      name: "Content Administrator",
      description: "Authors courses, lessons and assessments and curates the document library.",
      permissions: ["learning.author", "learning.assign", "documents.manage", "explore.content", "explore.shop"],
      ...base,
    },
    {
      id: "role-sysadmin",
      key: "system-admin",
      name: "System Administrator",
      description: "Configures the platform, access and integrations. Holds every demo permission.",
      permissions: [
        "documents.manage",
        "documents.purge",
        "learning.author",
        "learning.assign",
        "compliance.manage",
        "compliance.assign",
        "performance.manage-team",
        "performance.review",
        "people.manage",
        "settings.manage",
        "audit.view",
        "kpi.manage-team",
        "kpi.oversee",
        "kpi.configure",
        "explore.content",
        "explore.careers",
        "explore.shop",
        "explore.awards",
        "explore.configure",
        "intelligence.access",
        "intelligence.finance",
        "intelligence.workforce",
        "intelligence.publish",
        "intelligence.data",
      ],
      ...base,
    },
  ];
}

export function seedDepartments(clock: SeedClock): Department[] {
  const base = stamp(clock, 400);
  return [
    { id: "dep-ops", name: "Operations", headUserId: CURRENT_USER_ID, ...base },
    { id: "dep-eng", name: "Engineering", headUserId: "u-thabo", ...base },
    { id: "dep-consult", name: "Consulting", headUserId: "u-kagiso", ...base },
    { id: "dep-people", name: "People", headUserId: "u-lerato", ...base },
    { id: "dep-compliance", name: "Compliance & Governance", headUserId: "u-ayesha", ...base },
    { id: "dep-it", name: "IT", headUserId: "u-pieter", ...base },
  ];
}

type Person = [id: string, first: string, last: string, title: string, dept: string, role: User["roleKey"], startYearsAgo: number, startDayOffset: number];

const PEOPLE: Person[] = [
  [CURRENT_USER_ID, "John", "Mathebula", "Head of Operations", "dep-ops", "system-admin", 4, 12],
  ["u-naledi", "Naledi", "Mokoena", "Process Engineer", "dep-ops", "employee", 3, -60],
  ["u-thabo", "Thabo", "Maseko", "Software Engineer (Backend)", "dep-eng", "manager", 2, 20],
  ["u-kagiso", "Kagiso", "Lebone", "Consultant (Mining)", "dep-consult", "employee", 1, 45],
  ["u-lerato", "Lerato", "Dlamini", "People Partner", "dep-people", "hr", 5, -120],
  ["u-ayesha", "Ayesha", "Patel", "Compliance Lead", "dep-compliance", "compliance-officer", 6, 80],
  ["u-pieter", "Pieter", "van Wyk", "IT Systems Lead", "dep-it", "system-admin", 3, 150],
  ["u-sipho", "Sipho", "Ndlovu", "Delivery Analyst", "dep-ops", "employee", 2, -10],
  ["u-megan", "Megan", "Fourie", "Learning Designer", "dep-people", "content-admin", 2, 200],
  ["u-zanele", "Zanele", "Khumalo", "Business Analyst", "dep-consult", "employee", 1, -150],
  ["u-ruan", "Ruan", "Botha", "Data Engineer", "dep-eng", "employee", 1, 95],
  ["u-palesa", "Palesa", "Mahlangu", "Field Operations Coordinator", "dep-ops", "employee", 4, -30],
  ["u-anele", "Anele", "Zulu", "UX Designer", "dep-eng", "employee", 0, -200],
  ["u-tumi", "Tumi", "Sithole", "Engagement Manager", "dep-consult", "manager", 3, 30],
];

export function seedUsers(clock: SeedClock): User[] {
  return PEOPLE.map(([id, firstName, lastName, jobTitle, departmentId, roleKey, years, offset]) => {
    const start = new Date(clock.now);
    start.setFullYear(start.getFullYear() - years);
    start.setDate(start.getDate() + offset);
    return {
      id,
      firstName,
      lastName,
      email: `${firstName}.${lastName.replace(/\s+/g, "")}@himark.example`.toLowerCase(),
      jobTitle,
      departmentId,
      roleKey,
      managerId: id === CURRENT_USER_ID ? undefined : CURRENT_USER_ID,
      employmentStartDate: start.toISOString(),
      status: "active",
      ...stamp(clock, 300),
    };
  });
}

export function seedOrganisation(clock: SeedClock): Organisation[] {
  return [
    {
      id: "org-himark",
      name: "HIMARK SGC",
      timeZone: "Africa/Johannesburg",
      dateFormat: "dd MMM yyyy",
      weekStart: "monday",
      defaultLanguage: "en-ZA",
      brandPrimary: "#0F1C2E",
      brandAccent: "#00A7A0",
      theme: "light",
      performanceCycle: "annual",
      goalFramework: "OKRs",
      complianceCadence: "quarterly",
      declarationCadence: "employment-anniversary",
      reminderLeadDays: 14,
      assessmentPassMark: 70,
      assessmentMaxAttempts: 3,
      externalLearningBudget: 500000,
      sessionTimeoutMinutes: 30,
      requireMfa: true,
      kpiCycle: "annual",
      kpiReviewFrequency: "quarterly",
      capacityHealthyMax: 85,
      capacityApproachingMax: 100,
      ...stamp(clock, 400),
    },
  ];
}
