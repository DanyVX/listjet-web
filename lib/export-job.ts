/** Authorization and export orchestration; dependencies are supplied by the authenticated server route. */
export async function performJobExport(jobId: string, token: string, deps: {
  authenticate: (token: string) => Promise<string | null>;
  ownsJob: (jobId: string, userId: string) => Promise<boolean>;
  sync: (jobId: string, userId: string) => Promise<number>;
}): Promise<{ status: number; body: { error?: string; updated?: number } }> {
  if (!token) return { status: 401, body: { error: "Please sign in." } };
  try {
    const userId = await deps.authenticate(token);
    if (!userId) return { status: 401, body: { error: "Your session expired." } };
    if (!await deps.ownsJob(jobId, userId)) return { status: 404, body: { error: "Job not found." } };
    return { status: 200, body: { updated: await deps.sync(jobId, userId) } };
  } catch {
    return { status: 503, body: { error: "Could not update duplicate tracking. Check that the lifecycle migration has been applied." } };
  }
}
