import type { ValidationReport } from "@/lib/useGenerationStream";

export function getExportEligibility(validation: ValidationReport | null | undefined, titleEdits: Record<string, string> = {}) {
  if (!validation || typeof validation.critical_count !== "number" || typeof validation.can_export !== "boolean") {
    return { status: "not_checked" as const, canExport: false, blockingCount: 0, reason: "Validation was not checked. Run the preview again before exporting." };
  }
  const blockingCount = validation.critical_count;
  if (validation.can_export !== true || blockingCount !== 0) {
    return { status: "blocked" as const, canExport: false, blockingCount, reason: "Resolve the critical validation issues before exporting." };
  }
  const invalidTitles = Object.values(titleEdits).filter((title) => !title.trim() || title.length > 80).length;
  if (invalidTitles) return { status: "blocked" as const, canExport: false, blockingCount: invalidTitles, reason: "Edited titles must not be blank or exceed 80 characters." };
  return { status: "passed" as const, canExport: true, blockingCount, reason: "Validation passed; edited titles checked." };
}
