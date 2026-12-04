import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({ prepare: vi.fn(), report: vi.fn() }));
vi.mock("@/lib/generation-request", () => ({ prepareGeneration: mocks.prepare, buildPipelinePayload: vi.fn() }));
vi.mock("@/lib/observability", () => ({ reportError: mocks.report }));

import { POST } from "@/app/api/jobs/route";

describe("job enqueue quota reconciliation", () => {
  beforeEach(() => vi.clearAllMocks());

  function prepare(active: unknown, error: unknown, released: boolean) {
    const query = { select: vi.fn(), eq: vi.fn(), in: vi.fn(), limit: vi.fn() };
    query.select.mockReturnValue(query); query.eq.mockReturnValue(query); query.in.mockReturnValue(query);
    query.limit.mockResolvedValue({ data: active, error });
    const release = vi.fn().mockResolvedValue(released);
    mocks.prepare.mockResolvedValue({ admin: { from: () => query }, userId: "user", store: { id: "store" }, granted: 3, release });
    return release;
  }

  it.each([true, false])("reports the actual release outcome on an active job (released=%s)", async (released) => {
    const release = prepare([{ id: "job" }], null, released);
    const response = await POST(new NextRequest("http://localhost/api/jobs", { method: "POST", headers: { "x-forwarded-for": `test-${released}` } }));
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: "JOB_STILL_RUNNING", job_id: "job", quota_status: released ? "released" : "release_pending" });
    expect(release).toHaveBeenCalledWith(3);
  });

  it("fails closed and attempts release when the active-job lookup fails", async () => {
    const release = prepare(null, { message: "database unavailable" }, false);
    const response = await POST(new NextRequest("http://localhost/api/jobs", { method: "POST", headers: { "x-forwarded-for": "test-db" } }));
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ code: "UPSTREAM_ERROR", quota_status: "release_pending" });
    expect(release).toHaveBeenCalledWith(3);
  });
});
