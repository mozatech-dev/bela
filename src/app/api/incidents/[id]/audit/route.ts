import { checkRateLimit, getAuthContext, jsonError, jsonNoStore } from "@/lib/api/http";
import { redactAuditPayload, redactForAudit } from "@/lib/security/redact";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    checkRateLimit(request);
    const { id } = await params;
    const { record } = await getAuthContext(request, id);
    const events = [...record.auditEvents]
      .sort(
        (a, b) =>
          a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
      )
      .map((e) => ({ ...e, payload: redactAuditPayload(e.payload) }));
    const toolCalls = [...record.toolCalls]
      .sort(
        (a, b) =>
          a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
      )
      .map((tc) => ({
        ...tc,
        inputRedacted: redactAuditPayload(tc.inputRedacted),
        ...(tc.output !== undefined
          ? { output: redactForAudit(tc.output) }
          : {}),
      }));
    const agentSteps = [...record.steps]
      .sort((a, b) => {
        const ta = a.startedAt ?? "";
        const tb = b.startedAt ?? "";
        return (
          ta.localeCompare(tb) ||
          a.stepNo - b.stepNo ||
          a.id.localeCompare(b.id)
        );
      })
      .map((st) => ({
        ...st,
        ...(st.input !== undefined ? { input: redactForAudit(st.input) } : {}),
        ...(st.output !== undefined
          ? { output: redactForAudit(st.output) }
          : {}),
      }));
    return jsonNoStore({
      incidentId: record.id,
      events,
      toolCalls,
      agentSteps,
    });
  } catch (err) {
    return jsonError(err);
  }
}
