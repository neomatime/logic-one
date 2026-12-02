import type { TeamRepository } from "@/lib/api/contracts";
import { createId } from "@/lib/utils";
import type { ID, SupportAction, WorkItem } from "@/types/domain";
import { collection, getMockActor, nowIso, recordAudit, RepositoryError, request } from "./runtime";

const users = collection("users");
const items = collection("workItems");
const entries = collection("workEntries");
const profiles = collection("capacityProfiles");
const availability = collection("availability");
const actions = collection("supportActions");
const notifications = collection("notifications");
const workAudit = collection("workAuditEvents");

async function teamIds() {
  const actor = getMockActor();
  return new Set((await users.all()).filter((u) => u.managerId === actor && u.status === "active").map((u) => u.id));
}

async function assertInTeam(userId: ID) {
  if (!(await teamIds()).has(userId)) throw new RepositoryError("This person is not in your reporting line.", "validation");
}

/** Managers may only change commitments they allocated; employee-owned records stay read-only. */
async function managerTask(taskId: ID) {
  const task = await items.find(taskId);
  await assertInTeam(task.userId);
  if (task.personal) throw new RepositoryError("This record is not available.", "not-found");
  if (task.assignedBy !== getMockActor()) throw new RepositoryError("Only commitments you assigned can be changed. Request clarification from the employee instead.", "validation");
  return task;
}

async function notify(userId: ID, title: string, body: string) {
  await notifications.insert({ userId, title, body, href: "/kpis/work", category: "performance", read: false }, "ntf");
}

async function audit(task: Pick<WorkItem, "id">, action: string, summary: string) {
  await workAudit.insert({ actorId: getMockActor(), recordType: "task", recordId: task.id, action, summary }, "wae");
}

function revision(task: WorkItem, summary: string) {
  const { revisions: _r, corrections: _c, ...snapshot } = task;
  return [...task.revisions, { id: createId("rev"), at: nowIso(), by: getMockActor(), summary, snapshot: snapshot as unknown as Record<string, unknown> }];
}

async function logAction(input: Pick<SupportAction, "employeeId" | "type" | "note" | "taskId">, status: SupportAction["status"] = "resolved") {
  return actions.insert({ ...input, managerId: getMockActor(), status }, "sa");
}

export const mockTeamRepository: TeamRepository = {
  getTeamSnapshot: () =>
    request(async () => {
      const ids = await teamIds();
      const members = (await users.all()).filter((u) => ids.has(u.id));
      return {
        members,
        items: (await items.all()).filter((t) => ids.has(t.userId) && !t.personal),
        entries: (await entries.all()).filter((e) => ids.has(e.userId) && (e.category === "escalation" || e.category === "challenge")),
        profiles: (await profiles.all()).filter((p) => ids.has(p.userId)),
        availability: (await availability.all()).filter((a) => ids.has(a.userId)),
        supportActions: (await actions.all()).filter((a) => a.managerId === getMockActor()),
      };
    }),

  assignTask: (employeeId, input) =>
    request(async () => {
      await assertInTeam(employeeId);
      if (!input.title.trim()) throw new RepositoryError("Enter a task title.", "validation");
      const task = await items.insert(
        { ...input, userId: employeeId, status: "not-started", blocker: null, personal: false, carriedFrom: null, completedAt: null, assignedBy: getMockActor(), revisions: [], corrections: [] },
        "wi",
      );
      await notify(employeeId, "New commitment assigned", `“${task.title}” was added to your planner by your manager.`);
      await audit(task, "assigned", `Manager assigned “${task.title}”`);
      await logAction({ employeeId, type: "workload-adjusted", taskId: task.id, note: `Assigned “${task.title}” (${input.estimatedHours ?? "no"} h estimate)` });
      return task;
    }),

  updateAllocation: (taskId, patch, note) =>
    request(async () => {
      const task = await managerTask(taskId);
      const next = await items.patch(taskId, { ...patch, revisions: revision(task, `manager: ${Object.keys(patch).join(", ")}`) });
      await notify(task.userId, "Commitment updated by your manager", `“${task.title}”: ${note || Object.keys(patch).join(", ")} changed.`);
      await audit(task, "reprioritised", `Manager updated ${Object.keys(patch).join(", ")} on “${task.title}”`);
      await logAction({ employeeId: task.userId, type: patch.priority ? "reprioritised" : "workload-adjusted", taskId, note: note || `Updated ${Object.keys(patch).join(", ")}` });
      return next;
    }),

  reassignTask: (taskId, toUserId, note) =>
    request(async () => {
      const task = await managerTask(taskId);
      await assertInTeam(toUserId);
      if (toUserId === task.userId) throw new RepositoryError("Choose a different team member.", "validation");
      if (task.status === "completed") throw new RepositoryError("Completed work stays with the person who delivered it.", "validation");
      if (note.trim().length < 5) throw new RepositoryError("Explain the reassignment so both people understand it.", "validation");
      const next = await items.patch(taskId, { userId: toUserId, revisions: revision(task, `reassigned from ${task.userId}`) });
      await notify(task.userId, "Commitment reassigned", `“${task.title}” was reassigned by your manager: ${note}`);
      await notify(toUserId, "Commitment assigned to you", `“${task.title}” was reassigned to you: ${note}`);
      await audit(task, "reassigned", `Reassigned “${task.title}” to ${toUserId}: ${note}`);
      await logAction({ employeeId: task.userId, type: "reassigned", taskId, note });
      await recordAudit("task.reassigned", "WorkItem", taskId, `Reassigned “${task.title}”`);
      return next;
    }),

  withdrawAllocation: (taskId, note) =>
    request(async () => {
      const task = await managerTask(taskId);
      if (task.status === "completed") throw new RepositoryError("Completed work cannot be withdrawn.", "validation");
      const next = await items.patch(taskId, { status: "cancelled", revisions: revision(task, "withdrawn by manager") });
      await notify(task.userId, "Commitment withdrawn", `“${task.title}” was withdrawn by your manager: ${note}`);
      await audit(task, "withdrawn", `Withdrew “${task.title}”: ${note}`);
      await logAction({ employeeId: task.userId, type: "workload-adjusted", taskId, note: `Withdrawn: ${note}` });
      return next;
    }),

  requestClarification: (taskId, message) =>
    request(async () => {
      const task = await items.find(taskId);
      await assertInTeam(task.userId);
      if (task.personal) throw new RepositoryError("This record is not available.", "not-found");
      if (message.trim().length < 5) throw new RepositoryError("Write a short question.", "validation");
      await notify(task.userId, "Your manager asked about a commitment", `“${task.title}”: ${message}`);
      return logAction({ employeeId: task.userId, type: "clarification-request", taskId, note: message }, "open");
    }),

  reviewBlocker: (taskId, note) =>
    request(async () => {
      const task = await items.find(taskId);
      await assertInTeam(task.userId);
      if (task.status !== "blocked") throw new RepositoryError("This task is not blocked.", "validation");
      await notify(task.userId, "Your manager reviewed a blocker", `“${task.title}”: ${note}`);
      return logAction({ employeeId: task.userId, type: "blocker-reviewed", taskId, note }, "open");
    }),

  createSupportAction: (input) =>
    request(async () => {
      await assertInTeam(input.employeeId);
      if (input.note.trim().length < 5) throw new RepositoryError("Describe the action taken.", "validation");
      return logAction(input, "open");
    }),
  updateSupportAction: (id, patch) =>
    request(async () => {
      const a = await actions.find(id);
      if (a.managerId !== getMockActor()) throw new RepositoryError("You can only update your own records.", "validation");
      return actions.patch(id, patch);
    }),
  deleteSupportAction: (id) =>
    request(async () => {
      const a = await actions.find(id);
      if (a.managerId !== getMockActor()) throw new RepositoryError("You can only delete your own records.", "validation");
      if (a.type === "reassigned" || a.type === "reprioritised") throw new RepositoryError("Records of reassignments and reprioritisation are kept for transparency.", "conflict");
      await actions.remove(id);
    }),

  saveCapacityProfile: (userId, input) =>
    request(async () => {
      await assertInTeam(userId);
      if (input.weeklyHours <= 0 || input.weeklyHours > 60) throw new RepositoryError("Weekly hours must be between 1 and 60.", "validation");
      if (input.reservedWeeklyHours < 0 || input.reservedWeeklyHours >= input.weeklyHours) throw new RepositoryError("Reserved hours must be less than weekly hours.", "validation");
      const existing = (await profiles.all()).find((p) => p.userId === userId);
      return existing ? profiles.patch(existing.id, input) : profiles.insert({ ...input, userId }, "cap");
    }),
  createAvailability: (input) =>
    request(async () => {
      await assertInTeam(input.userId);
      if (input.end < input.start) throw new RepositoryError("The period must end after it starts.", "validation");
      return availability.insert(input, "av");
    }),
  deleteAvailability: (id) =>
    request(async () => {
      const a = await availability.find(id);
      await assertInTeam(a.userId);
      await availability.remove(id);
    }),
};
