export type ListJetErrorCode = "RATE_LIMITED_LOCAL" | "EBAY_DAILY_LIMIT_EXCEEDED" | "JOB_STILL_RUNNING" | "JOB_POLL_TIMEOUT" | "QUOTA_RELEASE_PENDING" | "NETWORK_ERROR" | "AUTH_ERROR" | "VALIDATION_ERROR" | "UPSTREAM_ERROR" | "UNKNOWN_ERROR";
export type QuotaStatus = "not_charged" | "held" | "released" | "release_pending" | "unknown";
export interface StructuredAppError {
  code: ListJetErrorCode;
  message: string;
  retry_after_seconds?: number;
  job_id?: string;
  job_status?: "queued" | "running" | "completed" | "failed" | "unknown";
  quota_status: QuotaStatus;
}
export function describeError(info: Partial<StructuredAppError> & { message: string }) {
  const quota = {
    not_charged: "No quota was reserved for this attempt.",
    held: "Quota is reserved while the job runs.",
    released: "Unused reserved quota was released.",
    release_pending: "Quota release is pending verification.",
    unknown: "The quota status could not be confirmed.",
  }[info.quota_status ?? "unknown"];
  if (info.code === "JOB_POLL_TIMEOUT" || info.code === "JOB_STILL_RUNNING")
    return { reason: "The job may still be running in the background.", safe: quota, fix: "Check the job status before starting another run.", checkStatus: true };
  if (info.code === "RATE_LIMITED_LOCAL")
    return { reason: "ListJet's request limit was reached.", safe: quota, fix: `Wait ${info.retry_after_seconds ?? 60} seconds and try again.`, checkStatus: false };
  if (info.code === "EBAY_DAILY_LIMIT_EXCEEDED")
    return { reason: "eBay's available daily API quota was exhausted.", safe: quota, fix: "Try again when the quota resets.", checkStatus: false };
  return { reason: info.message, safe: quota, fix: "Check your connection or settings and try again. If the issue persists, contact support.", checkStatus: false };
}

export function parseStructuredAppError(value: unknown, fallback = "Something went wrong."): StructuredAppError {
  const payload = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const codes: ListJetErrorCode[] = ["RATE_LIMITED_LOCAL", "EBAY_DAILY_LIMIT_EXCEEDED", "JOB_STILL_RUNNING", "JOB_POLL_TIMEOUT", "QUOTA_RELEASE_PENDING", "NETWORK_ERROR", "AUTH_ERROR", "VALIDATION_ERROR", "UPSTREAM_ERROR", "UNKNOWN_ERROR"];
  const quotas: QuotaStatus[] = ["not_charged", "held", "released", "release_pending", "unknown"];
  const code = codes.includes(payload.code as ListJetErrorCode) ? payload.code as ListJetErrorCode : "UNKNOWN_ERROR";
  const quota_status = quotas.includes(payload.quota_status as QuotaStatus) ? payload.quota_status as QuotaStatus : "unknown";
  const message = typeof payload.message === "string" ? payload.message : typeof payload.error === "string" ? payload.error : fallback;
  return { code, message, quota_status,
    ...(typeof payload.retry_after_seconds === "number" ? { retry_after_seconds: payload.retry_after_seconds } : {}),
    ...(typeof payload.job_id === "string" ? { job_id: payload.job_id } : {}),
    ...(["queued", "running", "completed", "failed", "unknown"].includes(String(payload.job_status)) ? { job_status: payload.job_status as StructuredAppError["job_status"] } : {}),
  };
}
