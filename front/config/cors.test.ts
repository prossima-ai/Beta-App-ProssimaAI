import {
  ALLOWED_HEADERS,
  isAllowedHeader,
  isAllowedOrigin,
} from "@app/config/cors";
import { describe, expect, it } from "vitest";

describe("isAllowedOrigin", () => {
  it("allows the current and the legacy Prossima SPA hostnames", () => {
    // uday.prossimatech.com is the app hostname since the 2026-09-19
    // rename; app.prossimatech.com (+ www.app) stay allowed until the old
    // Hostinger website is retired.
    expect(isAllowedOrigin("https://uday.prossimatech.com")).toBe(true);
    expect(isAllowedOrigin("https://app.prossimatech.com")).toBe(true);
    expect(isAllowedOrigin("https://www.app.prossimatech.com")).toBe(true);
  });

  it("rejects sibling subdomains and scheme variants", () => {
    expect(isAllowedOrigin("http://uday.prossimatech.com")).toBe(false);
    expect(isAllowedOrigin("https://uday.prossimatech.com.evil.tld")).toBe(
      false
    );
    expect(isAllowedOrigin("https://other.prossimatech.com")).toBe(false);
  });
});

describe("isAllowedHeader", () => {
  it("accepts the CSRF header", () => {
    expect(isAllowedHeader("x-csrf-token")).toBe(true);
    expect(ALLOWED_HEADERS).toContain("x-csrf-token");
  });

  it("rejects the tracing headers the Datadog browser SDK used to send", () => {
    // Nothing sends these since the browser SDK left (#392), so they are no
    // longer allowed: an allowlist entry without a producer is only surface.
    for (const header of [
      "traceparent",
      "tracestate",
      "x-datadog-origin",
      "x-datadog-parent-id",
      "x-datadog-sampling-priority",
      "x-datadog-trace-id",
    ]) {
      expect(isAllowedHeader(header)).toBe(false);
      expect(ALLOWED_HEADERS).not.toContain(header);
    }
  });
});
