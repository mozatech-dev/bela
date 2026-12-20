import { z } from "zod";

import {
  checkRateLimit,
  createSessionToken,
  assertAllowedOrigin,
  getDeps,
  getSessionTokenFromRequest,
  hashSessionToken,
  jsonError,
  jsonNoStore,
  readJson,
  setSessionCookie,
} from "@/lib/api/http";
import { DomainError } from "@/lib/orchestrator/errors";
import { buildEnvelope, createIncident } from "@/lib/orchestrator/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  consent: z.boolean().optional(),
  victim: z
    .object({
      name: z.string().optional(),
      phone: z.string().optional(),
      email: z.string().optional(),
    })
    .optional(),
  modus: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    checkRateLimit(request, "create");
    const raw = await readJson(request);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new DomainError(
        "CONSENT_REQUIRED",
        "Persetujuan (consent) wajib diberikan sebelum membuat insiden.",
      );
    }
    if ((raw as Record<string, unknown>).consent !== true) {
      throw new DomainError(
        "CONSENT_REQUIRED",
        "Persetujuan (consent) wajib diberikan sebelum membuat insiden.",
      );
    }
    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new DomainError(
        "VALIDATION_ERROR",
        `Input tidak valid: ${parsed.error.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; ")}`,
      );
    }
    const existingToken = getSessionTokenFromRequest(request);
    const token = existingToken ?? createSessionToken();
    const sessionHash = hashSessionToken(token);
    const deps = getDeps();
    assertAllowedOrigin(request, deps.config);
    const record = await createIncident(deps, {
      consent: true,
      sessionHash,
      victim: parsed.data.victim,
      modus: parsed.data.modus,
    });
    const response = jsonNoStore(buildEnvelope(record, deps), 201);
    setSessionCookie(response, token);
    return response;
  } catch (err) {
    return jsonError(err);
  }
}
