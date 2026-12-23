/**
 * BELA: tool `rdap.lookup`.
 *
 * - fixture: hanya domain uji sintetis `toko-style-id.shop` yang punya data
 *   deterministik (umur 2 hari). Domain lain -> `not_configured` (umur tidak
 *   diketahui; tidak mengarang umur/registrar).
 * - live: HTTP GET `https://rdap.org/domain/{domain}` (atau RDAP_URL) dengan
 *   timeout 5 dtk; 404 -> error "not_found"; gagal jaringan -> error
 *   "unavailable" (tidak pernah diklaim "tidak ada domain").
 * - Cache 24 jam (diatur registry).
 */

import { z } from "zod";

import type { RdapLookupInput, RdapLookupOutput } from "../contracts/tools";
import { ToolError } from "./errors";
import type { ToolImpl } from "./tool";

const DAY_MS = 24 * 60 * 60 * 1000;
const TIMEOUT_MS = 5000;

export const RDAP_CACHE_TTL_MS = DAY_MS;

interface KnownFixtureEntry {
  ageDays: number;
  registrar: string;
  statuses: string[];
}

const KNOWN_FIXTURE_DOMAINS: Record<string, KnownFixtureEntry> = {
  "toko-style-id.shop": {
    ageDays: 2,
    registrar: "Registrar Sintetis (DEMO)",
    statuses: ["client transfer prohibited", "client delete prohibited"],
  },
};

const DOMAIN_RE =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

export function normalizeDomain(raw: string): string {
  let value = raw.trim().toLowerCase();
  value = value.replace(/^[a-z][a-z0-9+.-]*:\/\//, "");
  value = value.replace(/^\/\//, "");
  value = value.split("/")[0];
  value = value.split("?")[0];
  value = value.split("#")[0];
  value = value.replace(/^www\./, "");
  value = value.replace(/:\d+$/, "");
  value = value.replace(/\.$/, "");
  return value;
}

export function fixtureRdapLookup(
  domain: string,
  now: Date,
): RdapLookupOutput {
  const normalized = normalizeDomain(domain);
  const entry = KNOWN_FIXTURE_DOMAINS[normalized];
  if (!entry) {
    return {
      domain: normalized,
      registeredAt: null,
      registrar: null,
      statuses: [],
      fetchedAt: now.toISOString(),
      ageDays: null,
      error: "not_configured",
    };
  }
  const registered = new Date(now.getTime() - entry.ageDays * DAY_MS);
  return {
    domain: normalized,
    registeredAt: registered.toISOString(),
    registrar: entry.registrar,
    statuses: [...entry.statuses],
    fetchedAt: now.toISOString(),
    ageDays: entry.ageDays,
  };
}

function extractRegistrar(data: Record<string, unknown>): string | null {
  const entities = data.entities;
  if (!Array.isArray(entities)) return null;
  for (const entityRaw of entities) {
    if (!entityRaw || typeof entityRaw !== "object") continue;
    const entity = entityRaw as Record<string, unknown>;
    const roles = Array.isArray(entity.roles) ? entity.roles : [];
    if (!roles.map(String).includes("registrar")) continue;
    const vcard = entity.vcardArray;
    if (Array.isArray(vcard) && Array.isArray(vcard[1])) {
      for (const line of vcard[1] as unknown[]) {
        if (!Array.isArray(line)) continue;
        if (line[0] === "fn" && typeof line[3] === "string" && line[3].trim()) {
          return line[3].trim();
        }
      }
    }
    if (typeof entity.handle === "string" && entity.handle.trim()) {
      return entity.handle.trim();
    }
    const nested = entity.entities;
    if (Array.isArray(nested)) {
      for (const child of nested) {
        if (!child || typeof child !== "object") continue;
        const c = child as Record<string, unknown>;
        const cRoles = Array.isArray(c.roles) ? c.roles.map(String) : [];
        if (!cRoles.includes("registrar")) continue;
        const cv = c.vcardArray;
        if (Array.isArray(cv) && Array.isArray(cv[1])) {
          for (const line of cv[1] as unknown[]) {
            if (
              Array.isArray(line) &&
              line[0] === "fn" &&
              typeof line[3] === "string" &&
              line[3].trim()
            ) {
              return line[3].trim();
            }
          }
        }
      }
    }
  }
  return null;
}

function extractRegisteredAt(data: Record<string, unknown>): string | null {
  const events = data.events;
  if (!Array.isArray(events)) return null;
  for (const evRaw of events) {
    if (!evRaw || typeof evRaw !== "object") continue;
    const ev = evRaw as Record<string, unknown>;
    if (
      ev.eventAction === "registration" &&
      typeof ev.eventDate === "string" &&
      !Number.isNaN(Date.parse(ev.eventDate))
    ) {
      return new Date(ev.eventDate).toISOString();
    }
  }
  return null;
}

export async function liveRdapLookup(
  domain: string,
  now: Date,
  baseUrl?: string | null,
): Promise<RdapLookupOutput> {
  const normalized = normalizeDomain(domain);
  const base = (baseUrl ?? "https://rdap.org").replace(/\/+$/, "");
  const url = `${base}/domain/${encodeURIComponent(normalized)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const fetchedAt = now.toISOString();
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { accept: "application/rdap+json, application/json" },
    });
    if (res.status === 404) {
      return {
        domain: normalized,
        registeredAt: null,
        registrar: null,
        statuses: [],
        fetchedAt,
        ageDays: null,
        error: "not_found",
      };
    }
    if (!res.ok) {
      return {
        domain: normalized,
        registeredAt: null,
        registrar: null,
        statuses: [],
        fetchedAt,
        ageDays: null,
        error: "unavailable",
      };
    }
    const data = (await res.json()) as Record<string, unknown>;
    const registeredAt = extractRegisteredAt(data);
    const registrar = extractRegistrar(data);
    const statuses = Array.isArray(data.status)
      ? (data.status as unknown[]).map(String)
      : [];
    let ageDays: number | null = null;
    if (registeredAt) {
      const diff = now.getTime() - Date.parse(registeredAt);
      ageDays = Math.max(0, Math.floor(diff / DAY_MS));
    }
    return {
      domain: normalized,
      registeredAt,
      registrar,
      statuses,
      fetchedAt,
      ageDays,
    };
  } catch {
    return {
      domain: normalized,
      registeredAt: null,
      registrar: null,
      statuses: [],
      fetchedAt,
      ageDays: null,
      error: "unavailable",
    };
  } finally {
    clearTimeout(timer);
  }
}

const inputSchema = z.object({
  domain: z.string().min(1, "domain wajib diisi"),
});

export const rdapLookupTool: ToolImpl<RdapLookupInput, RdapLookupOutput> = {
  id: "rdap.lookup",
  description: "Cek umur dan registrar domain lawan transaksi via RDAP.",
  status: "implemented",
  cacheable: true,
  cacheTtlMs: RDAP_CACHE_TTL_MS,
  liveCapable: true,
  autoFallback: true,
  inputSchema,
  async run(input, ctx) {
    const domain = normalizeDomain(input.domain);
    if (!DOMAIN_RE.test(domain)) {
      throw new ToolError(
        "invalid_input",
        `Domain tidak valid: "${input.domain}". Gunakan domain lowercase tanpa skema/path.`,
      );
    }
    if (ctx.mode === "fixture") {
      return fixtureRdapLookup(domain, ctx.now());
    }
    const live = await liveRdapLookup(domain, ctx.now(), ctx.config.rdapBaseUrl);
    // Di mode auto pada domain sintetis demo yang memang tidak terdaftar di RDAP publik,
    // kembalikan error unavailable agar registry fallback jujur ke fixture demo.
    if (
      live.error === "not_found" &&
      ctx.config.toolMode === "auto" &&
      !ctx.config.rdapBaseUrl &&
      Boolean(KNOWN_FIXTURE_DOMAINS[domain])
    ) {
      return { ...live, error: "unavailable" };
    }
    return live;
  },
};
