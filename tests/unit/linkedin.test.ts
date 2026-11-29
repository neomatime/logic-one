import { describe, expect, it } from "vitest";
import { isValidLinkedInInput, normaliseLinkedInUrl } from "@/lib/linkedin";

describe("LinkedIn profile links", () => {
  it("normalises common pasted forms to one https URL", () => {
    expect(normaliseLinkedInUrl("linkedin.com/in/jane-doe")).toBe("https://www.linkedin.com/in/jane-doe");
    expect(normaliseLinkedInUrl("www.linkedin.com/in/jane-doe/")).toBe("https://www.linkedin.com/in/jane-doe");
    expect(normaliseLinkedInUrl("https://za.linkedin.com/in/jane-doe?trk=share")).toBe("https://www.linkedin.com/in/jane-doe");
  });

  it("rejects other sites, non-profile pages and unsafe schemes", () => {
    for (const bad of ["example.com/in/jane", "https://linkedin.com.evil.test/in/jane", "https://www.linkedin.com/company/himark", "javascript:alert(1)", "https://www.linkedin.com/in/"]) {
      expect(normaliseLinkedInUrl(bad)).toBeNull();
    }
  });

  it("treats an empty field as valid because the link is optional", () => {
    expect(isValidLinkedInInput("")).toBe(true);
    expect(normaliseLinkedInUrl("  ")).toBeNull();
  });
});
