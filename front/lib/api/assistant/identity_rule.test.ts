import { findBrandingViolations } from "@app/lib/api/assistant/branding_guard";
import { PRODUCT_IDENTITY_RULE } from "@app/lib/api/assistant/identity_rule";
import { describe, expect, it } from "vitest";

describe("PRODUCT_IDENTITY_RULE", () => {
  it("is its own guidelines section", () => {
    expect(PRODUCT_IDENTITY_RULE.startsWith("## IDENTITY")).toBe(true);
  });

  it("names the product and the company behind it, and no other product", () => {
    expect(PRODUCT_IDENTITY_RULE).toContain("Uday");
    expect(PRODUCT_IDENTITY_RULE).toContain("Prossima");
    expect(findBrandingViolations(PRODUCT_IDENTITY_RULE)).toEqual([]);
  });
});
