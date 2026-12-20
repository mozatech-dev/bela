/**
 * BELA — registry & executor tool terpadu.
 *
 * `executeTool` tidak pernah melempar: selalu mengembalikan hasil terstruktur
 * `{ ok: true, output, modeUsed, cached, durationMs }` atau
 * `{ ok: false, error: { code, message, retryable }, modeUsed?, durationMs }`.
 * Jika `ctx.incident` diberikan, panggilan dicatat ke `toolCalls` insiden dan
 * event audit `tool.called`.
 */

import { createHash, randomUUID } from "node:crypto";

import {
  isToolName,
  type CalendarScheduleInput,
  type CalendarScheduleOutput,
  type LaporanSearchInput,
  type LaporanSearchOutput,
  type PdfRenderInput,
  type PdfRenderOutput,
  type RdapLookupInput,
  type RdapLookupOutput,
  type SmtpSendInput,
  type SmtpSendOutput,
  type ToolName,
  type VisionExtractInput,
  type VisionExtractOutput,
  type WebriskLookupInput,
  type WebriskLookupOutput,
} from "../contracts/tools";
import { appendAudit } from "../domain/types";
import { logError, logStructured } from "../logging/logger";
import { redactForAudit } from "../security/redact";
import { calendarScheduleTool } from "./calendar.schedule";
import { canonicalJson } from "./canonical";
import type { ToolContext, ToolExecutionMode, ToolRunContext } from "./context";
import { ToolError, toToolError, type ToolErrorShape } from "./errors";
import { laporanSearchTool } from "./laporan.search";
import { pdfRenderTool } from "./pdf.render";
import { rdapLookupTool } from "./rdap.lookup";
import { smtpSendTool } from "./smtp.send";
import type { ToolImpl, ToolModeUsed } from "./tool";
import { visionExtractTool } from "./vision.extract";
import { webriskLookupTool } from "./webrisk.lookup";

export interface ToolInputMap {
  "vision.extract": VisionExtractInput;
  "rdap.lookup": RdapLookupInput;
  "webrisk.lookup": WebriskLookupInput;
  "laporan.search": LaporanSearchInput;
  "pdf.render": PdfRenderInput;
  "smtp.send": SmtpSendInput;
  "calendar.schedule": CalendarScheduleInput;
}

export interface ToolOutputMap {
  "vision.extract": VisionExtractOutput;
  "rdap.lookup": RdapLookupOutput;
  "webrisk.lookup": WebriskLookupOutput;
  "laporan.search": LaporanSearchOutput;
  "pdf.render": PdfRenderOutput;
  "smtp.send": SmtpSendOutput;
  "calendar.schedule": CalendarScheduleOutput;
}

export type { ToolModeUsed } from "./tool";

export interface ToolSuccess<O = unknown> {
  ok: true;
  output: O;
  modeUsed: ToolModeUsed;
  cached: boolean;
  durationMs: number;
  warning?: string;
}

export interface ToolFailure {
  ok: false;
  error: ToolErrorShape;
  modeUsed?: ToolModeUsed;
  durationMs: number;
  cached?: boolean;
  warning?: string;
}

export type ToolExecutionResult<O = unknown> = ToolSuccess<O> | ToolFailure;

function widen<I, O>(tool: ToolImpl<I, O>): ToolImpl<unknown, unknown> {
  return tool as unknown as ToolImpl<unknown, unknown>;
}

export const TOOLS: Record<ToolName, ToolImpl<unknown, unknown>> = {
  "vision.extract": widen(visionExtractTool),
  "rdap.lookup": widen(rdapLookupTool),
  "webrisk.lookup": widen(webriskLookupTool),
  "laporan.search": widen(laporanSearchTool),
  "pdf.render": widen(pdfRenderTool),
  "smtp.send": widen(smtpSendTool),
  "calendar.schedule": widen(calendarScheduleTool),
};

export function toolCacheKey(
  name: ToolName,
  input: unknown,
  mode: ToolExecutionMode,
): string {
  return createHash("sha256")
    .update(`${name}|${canonicalJson(input)}|${mode}`)
    .digest("hex");
}

export function redactToolInput(input: unknown): Record<string, unknown> {
  if (input && typeof input === "object" && !Array.isArray(input)) {
    return redactForAudit(input) as Record<string, unknown>;
  }
  return { value: redactForAudit(input) };
}

export function redactToolOutput(output: unknown): unknown {
  return redactForAudit(output);
}

interface AttemptSuccess {
  ok: true;
  output: unknown;
  cached: boolean;
}

interface AttemptFailure {
  ok: false;
  error: ToolError;
}

type AttemptResult = AttemptSuccess | AttemptFailure;

function detectSoftFailure(output: unknown, name: ToolName, mode: ToolExecutionMode): ToolError | null {
  if (!output || typeof output !== "object" || Array.isArray(output)) return null;
  const err = (output as Record<string, unknown>).error;
  if (typeof err !== "string" || !err) return null;
  if (err === "unavailable") {
    return new ToolError(
      "unavailable",
      `Tool ${name} melaporkan status tidak tersedia pada mode ${mode}.`,
      { retryable: true, details: { toolError: err } },
    );
  }
  if (err === "not_configured") {
    return new ToolError(
      "not_configured",
      `Tool ${name} belum dikonfigurasi untuk mode ${mode}.`,
      { retryable: false, details: { toolError: err } },
    );
  }
  if (err === "rate_limited") {
    return new ToolError(
      "rate_limited",
      `Tool ${name} terkena rate limit pada mode ${mode}.`,
      { retryable: true, details: { toolError: err } },
    );
  }
  return null;
}

async function runAttempt(
  tool: ToolImpl<unknown, unknown>,
  name: ToolName,
  input: unknown,
  ctx: ToolContext,
  mode: ToolExecutionMode,
): Promise<AttemptResult> {
  let cacheKey: string | null = null;
  const cacheable = Boolean(tool.cacheable && tool.cacheTtlMs);
  if (cacheable) {
    cacheKey = toolCacheKey(name, input, mode);
    try {
      const cached = await ctx.repo.getToolCache(cacheKey, name);
      if (cached !== null && cached !== undefined) {
        return { ok: true, output: cached, cached: true };
      }
    } catch (err) {
      // Cache read gagal tidak boleh menggagalkan tool; catat tanpa PII.
      logStructured("warn", "tool.cache_read_failed", {
        tool: name,
        errorName: err instanceof Error ? err.name : "Error",
      });
    }
  }

  const runCtx: ToolRunContext = { ...ctx, mode };
  let output: unknown;
  try {
    output = await tool.run(input, runCtx);
  } catch (err) {
    return { ok: false, error: toToolError(err) };
  }

  const soft = detectSoftFailure(output, name, mode);
  if (soft) return { ok: false, error: soft };

  if (cacheable && cacheKey && tool.cacheTtlMs) {
    try {
      const expiresAt = new Date(
        ctx.now().getTime() + tool.cacheTtlMs,
      ).toISOString();
      await ctx.repo.setToolCache(
        cacheKey,
        name,
        output,
        expiresAt,
        ctx.incident?.id ?? null,
      );
    } catch (err) {
      // Cache write gagal tidak membatalkan hasil tool; catat tanpa PII.
      logStructured("warn", "tool.cache_write_failed", {
        tool: name,
        errorName: err instanceof Error ? err.name : "Error",
      });
    }
  }
  return { ok: true, output, cached: false };
}

function modeWarning(modeUsed: string | undefined, warning?: string): string | undefined {
  if (warning) return warning;
  if (modeUsed === "fixture") {
    return "Mode fixture: hasil sintetis/demo, bukan panggilan layanan eksternal live.";
  }
  if (modeUsed === "fixture_fallback") {
    return "Mode live gagal; memakai hasil fixture/fallback (bukan data live).";
  }
  return undefined;
}

function resolveExecutionMode(
  tool: ToolImpl<unknown, unknown>,
  ctx: ToolContext,
): ToolExecutionMode {
  if (tool.resolveMode) return tool.resolveMode(ctx.config);
  if (!tool.liveCapable) return "fixture";
  return ctx.config.toolMode === "live" ? "live" : "fixture";
}

function recordToolCall(
  name: ToolName,
  input: unknown,
  ctx: ToolContext,
  result: {
    ok: boolean;
    output?: unknown;
    error?: ToolErrorShape;
    cached: boolean;
    durationMs: number;
    modeUsed?: ToolModeUsed;
    warning?: string;
  },
): void {
  if (!ctx.incident) return;
  try {
    const nowIso = ctx.now().toISOString();
    const status = result.ok
      ? "ok"
      : result.error?.code === "unavailable" ||
          result.error?.code === "not_configured"
        ? "unavailable"
        : "error";
    const toolCallId = `tc_${randomUUID()}`;
    if (!Array.isArray(ctx.incident.toolCalls)) ctx.incident.toolCalls = [];
    ctx.incident.toolCalls.push({
      id: toolCallId,
      incidentId: ctx.incident.id,
      runId: ctx.runId,
      stepNo: ctx.stepNo,
      tool: name,
      inputRedacted: redactToolInput(input),
      ...(result.ok ? { output: redactToolOutput(result.output) } : {}),
      status,
      errorCode: result.error?.code,
      ...(result.modeUsed ? { modeUsed: result.modeUsed } : {}),
      ...(result.warning ? { warning: result.warning } : {}),
      durationMs: result.durationMs,
      cached: result.cached,
      createdAt: nowIso,
    });
    const calledPayload = {
      toolCallId,
      tool: name,
      status,
      modeUsed: result.modeUsed ?? null,
      cached: result.cached,
      durationMs: result.durationMs,
      errorCode: result.error?.code ?? null,
      ...(result.warning ? { warning: result.warning } : {}),
    };
    appendAudit(
      ctx.incident,
      {
        actorType: "tool",
        actorRef: name,
        eventType: "tool.called",
        payload: calledPayload,
      },
      ctx.now,
    );
    if (!result.ok) {
      // L04-05: kegagalan/penolakan tool selalu punya event audit eksplisit.
      appendAudit(
        ctx.incident,
        {
          actorType: "tool",
          actorRef: name,
          eventType: "tool.failed",
          payload: {
            toolCallId,
            tool: name,
            errorCode: result.error?.code ?? "unknown",
            modeUsed: result.modeUsed ?? null,
            durationMs: result.durationMs,
          },
        },
        ctx.now,
      );
    }
  } catch (err) {
    // Pencatatan audit/tool call tidak boleh melempar keluar executeTool,
    // tetapi kegagalannya tidak boleh hilang diam-diam.
    logError("tool.audit_record_failed", err, { tool: name });
  }
}

async function executeInternal(
  name: ToolName,
  input: unknown,
  ctx: ToolContext,
): Promise<ToolExecutionResult> {
  const startedAt = ctx.now().getTime();
  const elapsed = (): number => Math.max(0, ctx.now().getTime() - startedAt);

  if (!isToolName(name)) {
    return {
      ok: false,
      error: {
        code: "invalid_input",
        message: `Tool tidak dikenal: "${String(name)}".`,
        retryable: false,
      },
      durationMs: elapsed(),
    };
  }
  const tool = TOOLS[name];
  if (!tool) {
    return {
      ok: false,
      error: {
        code: "invalid_input",
        message: `Tool "${name}" belum terdaftar di registry.`,
        retryable: false,
      },
      durationMs: elapsed(),
    };
  }

  const parsed = tool.inputSchema.safeParse(input);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("; ");
    const error: ToolErrorShape = {
      code: "invalid_input",
      message: `Input tool ${name} tidak valid: ${issues}`,
      retryable: false,
    };
    const durationMs = elapsed();
    recordToolCall(name, input, ctx, {
      ok: false,
      error,
      cached: false,
      durationMs,
    });
    return { ok: false, error, durationMs };
  }

  const toolMode = ctx.config.toolMode;
  const canAutoFallback =
    tool.liveCapable &&
    !tool.resolveMode &&
    toolMode === "auto" &&
    tool.autoFallback;

  let attempt: AttemptResult;
  let modeUsed: ToolModeUsed;
  let warning: string | undefined;

  if (canAutoFallback) {
    const liveAttempt = await runAttempt(tool, name, parsed.data, ctx, "live");
    if (liveAttempt.ok) {
      attempt = liveAttempt;
      modeUsed = "live";
    } else {
      const fixtureAttempt = await runAttempt(
        tool,
        name,
        parsed.data,
        ctx,
        "fixture",
      );
      if (fixtureAttempt.ok) {
        attempt = fixtureAttempt;
        modeUsed = "fixture_fallback";
        warning = `Mode live gagal (${liveAttempt.error.code}); memakai fixture.`;
      } else {
        const durationMs = elapsed();
        recordToolCall(name, parsed.data, ctx, {
          ok: false,
          error: fixtureAttempt.error.toShape(),
          cached: false,
          durationMs,
          modeUsed: "fixture_fallback",
          warning: `Mode live gagal (${liveAttempt.error.code}); fixture juga gagal.`,
        });
        return {
          ok: false,
          error: fixtureAttempt.error.toShape(),
          modeUsed: "fixture_fallback",
          durationMs,
          warning: `Mode live gagal (${liveAttempt.error.code}); fixture juga gagal.`,
        };
      }
    }
  } else {
    const mode = resolveExecutionMode(tool, ctx);
    attempt = await runAttempt(tool, name, parsed.data, ctx, mode);
    modeUsed = mode;
  }

  const durationMs = elapsed();
  if (attempt.ok) {
    const finalModeUsed = tool.modeUsedFromOutput?.(attempt.output) ?? modeUsed;
    const effectiveWarning = modeWarning(finalModeUsed, warning);
    recordToolCall(name, parsed.data, ctx, {
      ok: true,
      output: attempt.output,
      cached: attempt.cached,
      durationMs,
      modeUsed: finalModeUsed,
      ...(effectiveWarning ? { warning: effectiveWarning } : {}),
    });
    return {
      ok: true,
      output: attempt.output,
      modeUsed: finalModeUsed,
      cached: attempt.cached,
      durationMs,
      ...(effectiveWarning ? { warning: effectiveWarning } : {}),
    };
  }

  const error = attempt.error.toShape();
  const effectiveWarning = modeWarning(modeUsed, warning);
  recordToolCall(name, parsed.data, ctx, {
    ok: false,
    error,
    cached: false,
    durationMs,
    modeUsed,
    ...(effectiveWarning ? { warning: effectiveWarning } : {}),
  });
  return {
    ok: false,
    error,
    modeUsed,
    durationMs,
    ...(effectiveWarning ? { warning: effectiveWarning } : {}),
  };
}

export async function executeTool<N extends ToolName>(
  name: N,
  input: ToolInputMap[N],
  ctx: ToolContext,
): Promise<ToolExecutionResult<ToolOutputMap[N]>> {
  try {
    const result = await executeInternal(name, input, ctx);
    return result as ToolExecutionResult<ToolOutputMap[N]>;
  } catch (err) {
    logError("tool.unhandled_error", err, { tool: name });
    const durationMs = 0;
    return {
      ok: false,
      error: toToolError(err).toShape(),
      durationMs,
    };
  }
}

export { ToolError };
