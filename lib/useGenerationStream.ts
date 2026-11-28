"use client";

import { useCallback, useRef, useState } from "react";
import { parseStructuredAppError } from "@/lib/error-presentation";

// ── Shapes mirrored from listjet-api's @@EVT@@ events + server.py's SSE
//    wrapper (see core/main.py emit() and server.py _stream_generation) ──

export type StageName =
  | "preparing"
  | "searching"
  | "generating"
  | "pricing"
  | "validating"
  | "finalizing";

export const STAGE_ORDER: { key: StageName; label: string }[] = [
  { key: "preparing", label: "Preparing your request" },
  { key: "searching", label: "Finding your items" },
  { key: "generating", label: "Generating listings" },
  { key: "pricing", label: "Applying pricing" },
  { key: "validating", label: "Running eBay validation" },
  { key: "finalizing", label: "Finalizing export" },
];

export type StageStatus = "pending" | "active" | "done";

export type ItemEvent = {
  index: number;
  total: number;
  item_id: string;
  title: string;
  status: "fetching" | "skipped" | "built";
  reason?: string;
  price?: number;
  sku?: string;
};

export type ValidationIssue = {
  id: string;
  severity: "critical" | "warning";
  category: string;
  row_index: number | null;
  item_id: string | null;
  title: string;
  what: string;
  why: string;
  fix: string;
};

export type ValidationReport = {
  score: number;
  health: Record<string, "green" | "yellow" | "red">;
  issues: ValidationIssue[];
  critical_count: number;
  warning_count: number;
  can_export: boolean;
};

export type ListingSummary = {
  row: number;
  item_id: string;
  sku: string;
  title: string;
  price: number;
  price_source: "automatic" | "manual";
  source_price: number;
  category: string;
  /** Human-readable eBay category name (from the bundled taxonomy). */
  category_name?: string;
  /** Full generated HTML description, for the themed preview. */
  description_html?: string;
  image: string;
};

export type CsvFile = { filename: string | null; content: string | null; size_bytes?: number | null };

export type DuplicateItem = {
  item_id: string;
  title: string;
  match_state?: "previewed" | "rejected" | "exported" | "confirmed_uploaded" | "legacy_processed";
  matched_at?: string;
  match_reason?: string;
  /** When this item was first listed (ISO date), if known. */
  first_seen?: string;
  /** The price we listed it at last time. */
  our_price?: number;
  /** The live eBay item number from the prior upload, if recorded. */
  ebay_item_num?: string;
};

export type GenerationResult = {
  exportTrackingMode?: "verified_job" | "ephemeral_stream";
  status: "success" | "empty";
  message?: string;
  /** Items skipped because this account already listed them before —
   *  the UI offers to keep them on a re-run. */
  duplicates?: DuplicateItem[];
  rows?: number;
  total_value?: number;
  keyword?: string;
  supplier?: string;
  validation?: ValidationReport;
  pricing_summary?: { adjusted: number; locked: number };
  listings?: ListingSummary[];
  ebay_csv?: CsvFile;
  tracking_csv?: CsvFile;
};

import type { ListJetErrorCode, QuotaStatus } from "@/lib/error-presentation";
export type SmartErrorInfo = {
  code?: ListJetErrorCode;
  quota_status?: QuotaStatus;
  job_id?: string;
  retry_after_seconds?: number;
  statusCode: number;
  message: string;
};

type Stats = {
  rowsProcessed: number;
  titlesGenerated: number;
  descriptionsGenerated: number;
  imagesValidated: number;
  warningsFound: number;
  errorsFound: number;
  csvRowsWritten: number;
};

export type GenerationState = {
  running: boolean;
  stages: Record<StageName, StageStatus>;
  currentStage: StageName | null;
  itemTotal: number;
  itemIndex: number;
  itemLog: ItemEvent[];
  stats: Stats;
  startedAt: number | null;
  finishedAt: number | null;
  stageTimestamps: Partial<Record<StageName, { start: number; done?: number }>>;
  result: GenerationResult | null;
  error: SmartErrorInfo | null;
};

const EMPTY_STATS: Stats = {
  rowsProcessed: 0,
  titlesGenerated: 0,
  descriptionsGenerated: 0,
  imagesValidated: 0,
  warningsFound: 0,
  errorsFound: 0,
  csvRowsWritten: 0,
};

function initialStages(): Record<StageName, StageStatus> {
  return {
    preparing: "pending",
    searching: "pending",
    generating: "pending",
    pricing: "pending",
    validating: "pending",
    finalizing: "pending",
  };
}

function initialState(): GenerationState {
  return {
    running: false,
    stages: initialStages(),
    currentStage: null,
    itemTotal: 0,
    itemIndex: 0,
    itemLog: [],
    stats: { ...EMPTY_STATS },
    startedAt: null,
    finishedAt: null,
    stageTimestamps: {},
    result: null,
    error: null,
  };
}

const MAX_LOG = 400;

export function initialGenerationState(): GenerationState {
  return initialState();
}

export function useGenerationStream() {
  const [state, setState] = useState<GenerationState>(initialState());
  const abortRef = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setState((s) => ({ ...s, running: false }));
  }, []);

  // Return to a clean slate (e.g. "Start a new run" after a completed
  // generation). Aborts any in-flight stream first.
  const reset = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setState(initialState());
  }, []);

  const start = useCallback(async (payload: Record<string, unknown>, token: string) => {
    setState({ ...initialState(), running: true, startedAt: Date.now() });
    const controller = new AbortController();
    abortRef.current = controller;

    let res: Response;
    try {
      res = await fetch("/api/process-listings/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    } catch {
      setState((s) => ({
        ...s,
        running: false,
        error: { statusCode: 0, message: "Network error — could not reach ListJet. Check your connection and try again." },
      }));
      return;
    }

    if (!res.ok || !res.body) {
      let data: unknown = {};
      try { data = await res.json(); } catch { data = {}; }
      setState((s) => ({ ...s, running: false, error: { statusCode: res.status, ...parseStructuredAppError(data, `Backend error (${res.status})`) } }));
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let idx: number;
        while ((idx = buffer.indexOf("\n\n")) !== -1) {
          const chunk = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 2);
          const line = chunk.split("\n").find((l) => l.startsWith("data: "));
          if (!line) continue;
          let evt: Record<string, unknown>;
          try {
            evt = JSON.parse(line.slice(6));
          } catch {
            continue;
          }
          if (evt.type === "result" && evt.data && typeof evt.data === "object") evt.data = { ...(evt.data as object), exportTrackingMode: "ephemeral_stream" };
          applyEvent(evt, setState);
        }
      }
    } catch {
      if (!controller.signal.aborted) {
        setState((s) => ({
          ...s,
          running: false,
          error: { statusCode: 0, message: "Connection was interrupted while generating. Please retry." },
        }));
      }
      return;
    }

    abortRef.current = null;

    // The stream can end without a terminal "result"/"error" event (backend
    // process killed mid-run, proxy closed the stream). The server side
    // already refunds the quota in that case — reflect it here too instead
    // of leaving the pipeline spinner running forever.
    setState((s) =>
      s.running
        ? {
            ...s,
            running: false,
            finishedAt: Date.now(),
            error: {
              statusCode: 0,
              message:
                "The generation ended unexpectedly. Your quota status could not be confirmed — check your account before retrying.",
            },
          }
        : s
    );
  }, []);

  return { state, start, cancel, reset };
}

// Exported so the job-polling hook (lib/useGenerationJob.ts) renders the
// exact same pipeline UI. Jobs store the identical @@EVT@@ payloads in
// generation_jobs.progress, so both transports share one reducer rather
// than growing a second, drifting copy.
export function applyEvent(evt: Record<string, unknown>, setState: (fn: (s: GenerationState) => GenerationState) => void) {
  const type = evt.type as string;

  if (type === "stage") {
    const stage = evt.stage as StageName;
    const status = evt.status as "start" | "done";
    setState((s) => {
      const stages = { ...s.stages };
      if (status === "start") {
        stages[stage] = "active";
      } else {
        stages[stage] = "done";
      }
      const stageTimestamps = { ...s.stageTimestamps };
      const now = Date.now();
      if (status === "start") {
        stageTimestamps[stage] = { start: now };
      } else {
        stageTimestamps[stage] = { start: stageTimestamps[stage]?.start ?? now, done: now };
      }
      const stats = { ...s.stats };
      if (stage === "generating" && status === "start") {
        // nothing yet — item events drive counts
      }
      if (stage === "validating" && status === "done") {
        stats.warningsFound = (evt.warnings as number) ?? stats.warningsFound;
        stats.errorsFound = (evt.critical as number) ?? stats.errorsFound;
      }
      if (stage === "generating" && status === "done") {
        stats.csvRowsWritten = (evt.built as number) ?? stats.csvRowsWritten;
      }
      return { ...s, stages, stageTimestamps, currentStage: status === "start" ? stage : s.currentStage, stats };
    });
    return;
  }

  if (type === "item") {
    const item = evt as unknown as ItemEvent;
    setState((s) => {
      const itemLog = [...s.itemLog, item].slice(-MAX_LOG);
      const stats = { ...s.stats };
      if (item.status === "fetching") {
        stats.rowsProcessed += 1;
      } else if (item.status === "built") {
        stats.titlesGenerated += 1;
        stats.descriptionsGenerated += 1;
        stats.imagesValidated += 1;
      }
      return { ...s, itemTotal: item.total, itemIndex: item.index, itemLog, stats };
    });
    return;
  }

  if (type === "complete") {
    // Informational only — the terminal "result"/"error" event carries the
    // payload the UI actually renders.
    return;
  }

  if (type === "result") {
    const data = evt.data as GenerationResult;
    setState((s) => ({ ...s, running: false, finishedAt: Date.now(), result: data }));
    return;
  }

  if (type === "error") {
    setState((s) => ({
      ...s,
      running: false,
      finishedAt: Date.now(),
      error: { statusCode: (evt.status_code as number) ?? 500, ...parseStructuredAppError(evt) },
    }));
    return;
  }
}
