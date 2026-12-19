/**
 * BELA — tool `webrisk.lookup`.
 *
 * Mode fixture (deterministik, tanpa jaringan):
 * - host `toko-style-id.shop` (atau subdomainnya) -> verdict "suspicious"
 *   dengan threatTypes ["SOCIAL_ENGINEERING"]. Dipilih "suspicious" (bukan
 *   "malicious") karena data sintetis hanya menunjukkan indikasi social
 *   engineering, bukan bukti malware.
 * - host contoh yang eksplisit aman (`*.invalid`, `example.com/.org/.net`,
 *   `*.example`) -> verdict "safe".
 * - URL lain -> verdict "unknown" + error "not_configured" (mode fixture tidak
 *   boleh berpura-pura URL tak dikenal itu aman).
 *
 * Mode live: Google Web Risk `uris:search` bila WEBRISK_API_KEY diisi;
 * tanpa kunci -> "unknown" + error "not_configured"; gagal jaringan ->
 * "unknown" + error "unavailable". Cache 12 jam (diatur registry).
 */

import { z } from "zod";

import type {
  WebriskLookupInput,
  WebriskLookupOutput,
} from "../contracts/tools";
import { ToolError } from "./errors";
import type { ToolImpl } from "./tool";

const HOUR_MS = 60 * 60 * 1000;
const TIMEOUT_MS = 5000;

export const WEBRISK_CACHE_TTL_MS = 12 * HOUR_MS;

const KNOWN_SUSPICIOUS_HOSTS = new Set(["toko-style-id.shop"]);

function isSuspiciousHost(hostname: string): boolean {
  const h = hostname.replace(/\.$/, "").toLowerCase();
  for (const known of KNOWN_SUSPICIOUS_HOSTS) {
    if (h === known || h.endsWith(`.${known}`)) return true;
  }
  return false;
}

function isExplicitlySafeHost(hostname: string): boolean {
  const h = hostname.replace(/\.$/, "").toLowerCase();
  if (h === "invalid" || h.endsWith(".invalid")) return true;
  if (h === "example" || h.endsWith(".example")) return true;
  for (const base of ["example.com", "example.org", "example.net"]) {
    if (h === base || h.endsWith(`.${base}`)) return true;
  }
  return false;
}

function parseHttpUrl(raw: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    throw new ToolError(
      "invalid_input",
      `URL tidak valid: "${raw}". Gunakan URL http/https lengkap.`,
    );
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new ToolError(
      "invalid_input",
      `URL harus memakai skema http atau https (didapat "${parsed.protocol}").`,
    );
  }
  if (!parsed.hostname) {
    throw new ToolError("invalid_input", `URL tidak memiliki host: "${raw}".`);
  }
  return parsed;
}

export function fixtureWebriskLookup(
  rawUrl: string,
  now: Date,
): WebriskLookupOutput {
  const url = rawUrl.trim();
  const parsed = parseHttpUrl(url);
  const checkedAt = now.toISOString();
  if (isSuspiciousHost(parsed.hostname)) {
    return {
      url,
      verdict: "suspicious",
      source: "webrisk",
      checkedAt,
      threatTypes: ["SOCIAL_ENGINEERING"],
    };
  }
  if (isExplicitlySafeHost(parsed.hostname)) {
    return {
      url,
      verdict: "safe",
      source: "webrisk",
      checkedAt,
      threatTypes: [],
    };
  }
  return {
    url,
    verdict: "unknown",
    source: "webrisk",
    checkedAt,
    threatTypes: [],
    error: "not_configured",
  };
}

export async function liveWebriskLookup(
  rawUrl: string,
  now: Date,
  apiKey: string | null,
): Promise<WebriskLookupOutput> {
  const url = rawUrl.trim();
  parseHttpUrl(url);
  const checkedAt = now.toISOString();
  if (!apiKey) {
    return {
      url,
      verdict: "unknown",
      source: "webrisk",
      checkedAt,
      threatTypes: [],
      error: "not_configured",
    };
  }
  const endpoint = new URL("https://webrisk.googleapis.com/v1/uris:search");
  endpoint.searchParams.set("key", apiKey);
  endpoint.searchParams.set("uri", url);
  for (const t of ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"]) {
    endpoint.searchParams.append("threatTypes", t);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(endpoint, {
      signal: controller.signal,
      headers: { accept: "application/json" },
    });
    if (!res.ok) {
      return {
        url,
        verdict: "unknown",
        source: "webrisk",
        checkedAt,
        threatTypes: [],
        error: "unavailable",
      };
    }
    const data = (await res.json()) as Record<string, unknown>;
    const types: string[] = [];
    const threat = data.threat as Record<string, unknown> | undefined;
    if (threat && Array.isArray(threat.types)) {
      for (const t of threat.types) types.push(String(t));
    }
    if (types.length > 0) {
      return {
        url,
        verdict: "malicious",
        source: "webrisk",
        checkedAt,
        threatTypes: [...new Set(types)],
      };
    }
    return {
      url,
      verdict: "safe",
      source: "webrisk",
      checkedAt,
      threatTypes: [],
    };
  } catch {
    return {
      url,
      verdict: "unknown",
      source: "webrisk",
      checkedAt,
      threatTypes: [],
      error: "unavailable",
    };
  } finally {
    clearTimeout(timer);
  }
}

const inputSchema = z.object({
  url: z.string().min(1, "url wajib diisi"),
});

export const webriskLookupTool: ToolImpl<
  WebriskLookupInput,
  WebriskLookupOutput
> = {
  id: "webrisk.lookup",
  description: "Cek reputasi URL berbahaya via Web Risk.",
  status: "implemented",
  cacheable: true,
  cacheTtlMs: WEBRISK_CACHE_TTL_MS,
  liveCapable: true,
  autoFallback: true,
  inputSchema,
  async run(input, ctx) {
    if (ctx.mode === "fixture") {
      return fixtureWebriskLookup(input.url, ctx.now());
    }
    return liveWebriskLookup(input.url, ctx.now(), ctx.config.webriskApiKey);
  },
};

export { isSuspiciousHost, isExplicitlySafeHost };
