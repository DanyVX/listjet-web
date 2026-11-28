import { describe, expect, it } from "vitest";
import { getExportEligibility } from "../export-eligibility";
import { formatStoreCurrency } from "../currency";

describe("export eligibility", () => {
  it("blocks missing and critical validation", () => {
    expect(getExportEligibility(null).status).toBe("not_checked");
    expect(getExportEligibility({ score: 0, health: {}, issues: [], warning_count: 0, critical_count: 1, can_export: true }).canExport).toBe(false);
  });
  it("allows only a checked report without critical issues", () => {
    expect(getExportEligibility({ score: 100, health: {}, issues: [], warning_count: 0, critical_count: 0, can_export: true }).canExport).toBe(true);
    expect(getExportEligibility({ score: 100, health: {}, issues: [], warning_count: 0, critical_count: 0, can_export: false }).canExport).toBe(false);
  });
});

describe("store currency", () => {
  it("uses the selected currency", () => {
    expect(formatStoreCurrency(12.5, "USD")).toBe("$12.50");
    expect(formatStoreCurrency(12.5, "GBP")).toBe("£12.50");
  });
});
