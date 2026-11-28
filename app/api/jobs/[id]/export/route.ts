import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { performJobExport } from "@/lib/export-job";

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const { id } = await ctx.params;
  const admin = supabaseAdmin();
  const result = await performJobExport(id, token, {
    authenticate: async (t) => {
      const { data, error } = await admin.auth.getUser(t);
      return error ? null : data.user?.id ?? null;
    },
    ownsJob: async (jobId, userId) => {
      const { data, error } = await admin.from("generation_jobs").select("id").eq("id", jobId).eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return !!data;
    },
    sync: async (jobId, userId) => {
      const { data, error } = await admin.rpc("mark_generation_exported", { p_job_id: jobId, p_user_id: userId });
      if (error) throw error;
      return data;
    },
  });
  return NextResponse.json(result.body, { status: result.status });
}
