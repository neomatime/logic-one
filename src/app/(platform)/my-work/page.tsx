import { redirect } from "next/navigation";

/**
 * My Work was repurposed into My Journey. Old links keep working: achievements open in
 * My Journey; the planner, work log and history open in KPIs → Work & evidence.
 */
export default async function MyWorkRedirect({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  if (tab === "achievements") redirect("/my-journey?tab=achievements");
  redirect(`/kpis/work${tab === "log" || tab === "history" || tab === "planner" ? `?tab=${tab}` : ""}`);
}
