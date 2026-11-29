/**
 * LinkedIn profile links on people profiles.
 *
 * Accepts what people usually paste ("linkedin.com/in/name", "www.linkedin.com/in/name/",
 * "https://za.linkedin.com/in/name?trk=...") and returns one clean https URL, or null when
 * the value is not a LinkedIn personal profile. Only profile paths (/in/...) are accepted, so
 * the field cannot be used to link to arbitrary sites.
 */
export function normaliseLinkedInUrl(value: string | null | undefined): string | null {
  const raw = (value ?? "").trim();
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  if (host !== "linkedin.com" && !host.endsWith(".linkedin.com")) return null;
  const match = url.pathname.match(/^\/in\/([A-Za-z0-9\-_%.]{3,100})\/?$/);
  if (!match) return null;
  return `https://www.linkedin.com/in/${match[1]}`;
}

export const LINKEDIN_HINT = "Paste the link to a LinkedIn profile, e.g. linkedin.com/in/your-name.";
export const LINKEDIN_ERROR = "Enter a LinkedIn profile link (linkedin.com/in/…).";

/** True for an empty value (the field is optional) or a valid profile link. */
export const isValidLinkedInInput = (value: string) => !value.trim() || normaliseLinkedInUrl(value) !== null;
