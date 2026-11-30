import { beforeEach, describe, expect, it } from "vitest";
import { database } from "@/lib/api/mock-adapters/database";
import { contrast, darkBackgroundProblem, darkSurfaceTokens } from "@/lib/organisation-config/colour";
import { repositories, setSessionActor } from "@/lib/repositories";

const x = repositories.explore;

beforeEach(async () => {
  setSessionActor("u-john");
  await database.reset();
});

describe("Dark mode background", () => {
  it("accepts dark colours and rejects ones that make text unreadable", () => {
    expect(darkBackgroundProblem(null)).toBeNull();
    expect(darkBackgroundProblem("#0e1620")).toBeNull();
    expect(darkBackgroundProblem("#1a0b2e")).toBeNull();
    expect(darkBackgroundProblem("#7a8899")).toMatch(/too light/);
    expect(darkBackgroundProblem("navy")).toMatch(/hex code/);
    expect(contrast("#ffffff", "#000000")).toBeCloseTo(21, 0);
  });

  it("derives panel and border shades from the one colour", () => {
    const t = darkSurfaceTokens("#1a0b2e");
    expect(t["--color-white"]).toBe("#1a0b2e");
    expect(t["--color-line"]).toContain("#1a0b2e");
  });

  it("is saved by administrators and validated by the repository", async () => {
    expect((await x.updateConfig({ darkBackground: "#1a0b2e" })).darkBackground).toBe("#1a0b2e");
    await expect(x.updateConfig({ darkBackground: "#cccccc" })).rejects.toThrow(/too light/);
    expect((await x.updateConfig({ darkBackground: null })).darkBackground).toBeNull();
    setSessionActor("u-naledi");
    await expect(x.updateConfig({ darkBackground: "#1a0b2e" })).rejects.toThrow(/permission/);
  });
});

describe("Product logo", () => {
  it("keeps a dark-background logo on its own", async () => {
    const blobId = await x.uploadImage(new File([new Uint8Array([1, 2, 3])], "dark.png", { type: "image/png" }));
    const c = await x.updateConfig({ product: { logoDarkBlobId: blobId } });
    expect(c.product).toEqual({ logoDarkBlobId: blobId });
  });
});
