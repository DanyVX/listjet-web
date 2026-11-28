export type WorkflowStage = "idle" | "generating_preview" | "preview_generated" | "csv_prepared" | "csv_downloaded" | "confirmed_uploaded";
export type WorkflowEvent = "start" | "preview_ready" | "prepare" | "download" | "confirm_upload" | "reset";
export function nextWorkflowStage(stage: WorkflowStage, event: WorkflowEvent): WorkflowStage {
  if (event === "reset") return "idle";
  if (event === "start") return "generating_preview";
  if (event === "preview_ready" && stage === "generating_preview") return "preview_generated";
  if (event === "prepare" && stage === "preview_generated") return "csv_prepared";
  if (event === "download" && (stage === "csv_prepared" || stage === "csv_downloaded")) return "csv_downloaded";
  if (event === "confirm_upload" && stage === "csv_downloaded") return "confirmed_uploaded";
  return stage;
}
