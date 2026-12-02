import { describe, expect, it } from "vitest";
import { safeRedirectPath } from "./utils";

describe("safeRedirectPath", () => {
  it("keeps local paths with query strings", () => {
    expect(safeRedirectPath("/join/token?source=invite")).toBe("/join/token?source=invite");
  });

  it("rejects external URLs and protocol-relative paths", () => {
    expect(safeRedirectPath("https://evil.example")).toBe("/dashboard");
    expect(safeRedirectPath("//evil.example")).toBe("/dashboard");
  });

  it("rejects backslash-based external redirects", () => {
    expect(safeRedirectPath("/\\evil.example")).toBe("/dashboard");
    expect(safeRedirectPath("/%5C%5Cevil.example")).toBe("/dashboard");
    expect(safeRedirectPath("/%2F%2Fevil.example")).toBe("/dashboard");
  });
});
