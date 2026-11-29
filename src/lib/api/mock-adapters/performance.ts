import type { PerformanceRepository } from "@/lib/api/contracts";
import { createId } from "@/lib/utils";
import { collection, getMockActor, nowIso, recordAudit, RepositoryError, request } from "./runtime";

const reviews = collection("reviews");
const plans = collection("developmentPlans");
const training = collection("externalTraining");
const funding = collection("fundingRequests");
const snapshots = collection("snapshots");
const reports = collection("savedReports");

export const mockPerformanceRepository: PerformanceRepository = {
  listReviews: () => request(() => reviews.all()),
  createReview: (input) =>
    request(() => reviews.insert({ ...input, reviewerId: getMockActor(), status: "draft", rating: null, outcome: null, comments: [], finalisedAt: null }, "rev")),
  updateReview: (id, patch) =>
    request(async () => {
      const current = await reviews.find(id);
      if (current.status === "finalised") throw new RepositoryError("Finalised reviews are part of the permanent review history and cannot be edited.", "validation");
      const finalising = patch.status === "finalised";
      if (finalising && (!patch.rating && !current.rating)) throw new RepositoryError("Add a rating before finalising the review.", "validation");
      const review = await reviews.patch(id, { ...patch, finalisedAt: finalising ? nowIso() : current.finalisedAt });
      if (finalising) await recordAudit("review.finalised", "PerformanceReview", id, `Finalised ${review.period} review`);
      return review;
    }),
  addReviewComment: (id, body) =>
    request(async () => {
      const current = await reviews.find(id);
      if (current.status === "finalised") throw new RepositoryError("Finalised reviews cannot receive new comments.", "validation");
      return reviews.patch(id, { comments: [...current.comments, { id: createId("rc"), authorId: getMockActor(), body, createdAt: nowIso() }] });
    }),
  deleteReview: (id) =>
    request(async () => {
      const review = await reviews.find(id);
      if (review.status !== "draft") throw new RepositoryError("Only draft reviews can be removed.", "validation");
      await reviews.remove(id);
    }),

  listDevelopmentPlans: () => request(() => plans.all()),
  createDevelopmentPlan: (input) =>
    request(() => plans.insert({ ...input, userId: getMockActor(), stage: "define-goals", status: "draft" }, "dp")),
  updateDevelopmentPlan: (id, patch) =>
    request(async () => {
      const plan = await plans.patch(id, patch);
      if (patch.status === "archived") await recordAudit("plan.archived", "DevelopmentPlan", id, `Archived ${plan.title}`);
      return plan;
    }),
  deleteDevelopmentPlan: (id) =>
    request(async () => {
      const plan = await plans.find(id);
      if (plan.status !== "draft") throw new RepositoryError("Only draft plans can be removed. Archive active plans instead.", "validation");
      await plans.remove(id);
    }),

  listExternalTraining: () => request(() => training.all()),
  createExternalTraining: (input) =>
    request(async () => {
      const record = await training.insert({ ...input, userId: getMockActor(), supportingDocumentIds: [], completedAt: input.status === "completed" ? nowIso() : null }, "ext");
      await recordAudit("training.created", "ExternalTraining", record.id, `Added external training ${record.programme}`);
      return record;
    }),
  updateExternalTraining: (id, patch) =>
    request(async () => {
      const current = await training.find(id);
      const status = patch.status ?? current.status;
      return training.patch(id, {
        ...patch,
        progress: status === "completed" ? 100 : (patch.progress ?? current.progress),
        completedAt: status === "completed" ? (current.completedAt ?? nowIso()) : null,
      });
    }),
  deleteExternalTraining: (id) =>
    request(async () => {
      const record = await training.find(id);
      if (record.status !== "planned") throw new RepositoryError("Only planned records can be removed. Withdraw active programmes instead.", "validation");
      await training.remove(id);
    }),

  listFundingRequests: () => request(() => funding.all()),
  createFundingRequest: ({ submit, ...input }) =>
    request(async () => {
      const req = await funding.insert({ ...input, userId: getMockActor(), status: submit ? "submitted" : "draft", submittedAt: submit ? nowIso() : null, decidedAt: null }, "fr");
      if (submit) await recordAudit("funding.submitted", "FundingRequest", req.id, `Submitted funding request for ${req.programme}`);
      return req;
    }),
  updateFundingRequest: (id, patch) =>
    request(async () => {
      const current = await funding.find(id);
      if (current.status === "approved" || current.status === "declined") throw new RepositoryError("Decided requests cannot be changed.", "validation");
      const submitting = patch.status === "submitted" && current.status !== "submitted";
      const req = await funding.patch(id, { ...patch, submittedAt: submitting ? nowIso() : current.submittedAt });
      if (patch.status === "withdrawn") await recordAudit("funding.withdrawn", "FundingRequest", id, `Withdrew funding request for ${req.programme}`);
      return req;
    }),
  deleteFundingRequest: (id) =>
    request(async () => {
      const req = await funding.find(id);
      if (req.status !== "draft") throw new RepositoryError("Only draft requests can be removed. Withdraw submitted requests instead.", "validation");
      await funding.remove(id);
    }),

  listSnapshots: () => request(() => snapshots.all()),

  listSavedReports: () => request(() => reports.all()),
  saveReport: (input) => request(() => reports.insert({ ...input, starred: false, generatedAt: nowIso() }, "rep")),
  updateSavedReport: (id, patch) => request(() => reports.patch(id, patch)),
  deleteSavedReport: (id) => request(() => reports.remove(id)),
};
