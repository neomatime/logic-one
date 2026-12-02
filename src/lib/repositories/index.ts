/**
 * Repository composition root.
 *
 * This is the single place that decides which data adapters the application uses.
 * Feature code imports `repositories` from here and depends only on the contracts in
 * `@/lib/api/contracts`. To connect a real backend, implement those contracts with
 * HTTP adapters (for example in `@/lib/api/http-adapters`) and swap them in below.
 */
import type { Repositories } from "@/lib/api/contracts";
import { getMockActor, setMockActor } from "@/lib/api/mock-adapters/runtime";
import { mockComplianceRepository } from "@/lib/api/mock-adapters/compliance";
import { mockDocumentsRepository } from "@/lib/api/mock-adapters/documents";
import { mockKpiRepository } from "@/lib/api/mock-adapters/kpis";
import { mockLearningRepository } from "@/lib/api/mock-adapters/learning";
import { mockOrganisationRepository, mockSystemRepository } from "@/lib/api/mock-adapters/organisation";
import { mockPerformanceRepository } from "@/lib/api/mock-adapters/performance";
import { mockAwardsRepository } from "@/lib/api/mock-adapters/awards";
import { mockExploreRepository } from "@/lib/api/mock-adapters/explore";
import { mockOfficeRepository } from "@/lib/api/mock-adapters/office";
import { mockTeamRepository } from "@/lib/api/mock-adapters/team";
import { mockEvidenceRepository, mockWorkRepository } from "@/lib/api/mock-adapters/work";
import { mockJourneyRepository } from "@/lib/api/mock-adapters/journey";
import { mockIntelligenceRepository } from "@/lib/api/mock-adapters/intelligence";

export const repositories: Repositories = {
  documents: mockDocumentsRepository,
  learning: mockLearningRepository,
  compliance: mockComplianceRepository,
  performance: mockPerformanceRepository,
  kpis: mockKpiRepository,
  work: mockWorkRepository,
  journey: mockJourneyRepository,
  intelligence: mockIntelligenceRepository,
  evidence: mockEvidenceRepository,
  team: mockTeamRepository,
  explore: mockExploreRepository,
  awards: mockAwardsRepository,
  office: mockOfficeRepository,
  organisation: mockOrganisationRepository,
  system: mockSystemRepository,
};

export { setMockActor as setSessionActor, RepositoryError } from "@/lib/api/mock-adapters/runtime";

/**
 * Demo-only: runs one repository call as another seeded user so a single person can
 * walk through two-party workflows (e.g. an employee signing). Clearly labelled in
 * the UI; it has no equivalent in production, where each party signs in themselves.
 */
export async function demoActAs<T>(userId: string, run: () => Promise<T>): Promise<T> {
  const previous = getMockActor();
  setMockActor(userId);
  try {
    return await run();
  } finally {
    setMockActor(previous);
  }
}
