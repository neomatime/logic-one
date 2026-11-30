import type { HubConfig, SupportContact } from "@/types/explore";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Problems with hub records, shared by the editor and the repository. Empty means valid. */
export function hubProblems(hub: HubConfig | undefined, support: SupportContact[] | undefined): string[] {
  const out: string[] = [];
  for (const [i, s] of (hub?.systems ?? []).entries()) {
    const name = s.name.trim() || `System ${i + 1}`;
    if (!s.name.trim()) out.push(`System ${i + 1} needs a name.`);
    if (s.url && !/^https:\/\/[^\s]+\.[^\s]+$/.test(s.url.trim())) out.push(`${name}: the link must start with https://.`);
    if (s.learnHref && !/^\/(?!\/)/.test(s.learnHref)) out.push(`${name}: the training link must be a page in LOGIC ONE, starting with /.`);
  }
  for (const [i, r] of (hub?.resources ?? []).entries()) {
    const title = r.title.trim() || `Resource ${i + 1}`;
    if (!r.title.trim()) out.push(`Resource ${i + 1} needs a title.`);
    if (r.href && !/^\/(?!\/)/.test(r.href.trim())) out.push(`${title}: the link must be a page in LOGIC ONE, starting with /.`);
  }
  for (const [i, c] of (support ?? []).entries()) {
    const label = c.label.trim() || `Support team ${i + 1}`;
    if (!c.label.trim()) out.push(`Support team ${i + 1} needs a name.`);
    if (!EMAIL.test(c.email.trim())) out.push(`${label}: enter a valid email address.`);
  }
  return out;
}
