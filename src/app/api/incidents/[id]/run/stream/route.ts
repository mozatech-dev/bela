/**
 * BELA: endpoint SSE progres langkah agen secara real-time
 * (`POST /api/incidents/:id/run/stream`).
 *
 * Menjalankan orkestrator 6 langkah yang sama persis dengan `POST /run` dan
 * mengirim event `step` saat tiap langkah dimulai/selesai, lalu `done` berisi
 * amplop insiden lengkap.
 */

import {
  checkRateLimit,
  getAuthContext,
  jsonError,
  readJson,
} from "@/lib/api/http";
import {
  buildEnvelope,
  runAgent,
  type AgentProgressEvent,
} from "@/lib/orchestrator/service";
import { isDomainError } from "@/lib/orchestrator/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sseChunk(payload: unknown): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(payload)}\n\n`);
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let ctx: Awaited<ReturnType<typeof getAuthContext>>;
  try {
    checkRateLimit(request);
    const { id } = await params;
    ctx = await getAuthContext(request, id);
    await readJson(request);
  } catch (err) {
    return jsonError(err);
  }

  const { deps, record } = ctx;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const safeSend = (payload: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(sseChunk(payload));
        } catch {
          closed = true;
        }
      };

      try {
        const updated = await runAgent(deps, record, {
          onProgress: (ev: AgentProgressEvent) => {
            safeSend(ev);
          },
        });
        safeSend({
          type: "done",
          incident: buildEnvelope(updated, deps),
        });
      } catch (err) {
        const code = isDomainError(err) ? err.code : "INTERNAL_ERROR";
        const message =
          err instanceof Error ? err.message : "Agen gagal dijalankan.";
        safeSend({
          type: "error",
          error: { code, message },
        });
      } finally {
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // abaikan
          }
        }
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-store, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    },
  });
}
