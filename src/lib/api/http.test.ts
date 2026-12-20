import test from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";

import { DomainError } from "../orchestrator/errors";
import { ToolError } from "../tools";
import {
  assertAllowedOrigin,
  checkRateLimit,
  trustedClientIp,
  createSessionToken,
  getSessionHashFromRequest,
  getSessionTokenFromRequest,
  hashSessionToken,
  jsonError,
  parseBody,
  readJson,
  requireSessionHash,
  resetRateLimitForTests,
  SESSION_COOKIE,
  setSessionCookie,
} from "./http";
import { NextResponse } from "next/server";

test("session cookie helpers: token, hash, parse, require, set-cookie", () => {
  const token = createSessionToken();
  assert.match(token, /^[0-9a-f]{64}$/);
  assert.notEqual(createSessionToken(), token);
  const hash = hashSessionToken(token);
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.equal(hashSessionToken(token), hash);

  const req = new Request("http://localhost/api/incidents/x", {
    headers: { cookie: `foo=bar; ${SESSION_COOKIE}=${token}; baz=1` },
  });
  assert.equal(getSessionTokenFromRequest(req), token);
  assert.equal(getSessionHashFromRequest(req), hash);
  assert.equal(requireSessionHash(req), hash);

  const noCookie = new Request("http://localhost/api/incidents/x");
  assert.equal(getSessionHashFromRequest(noCookie), null);
  assert.throws(
    () => requireSessionHash(noCookie),
    (err: unknown) =>
      err instanceof DomainError && err.code === "SESSION_INVALID" && err.httpStatus === 401,
  );

  const response = NextResponse.json({ ok: true });
  setSessionCookie(response, token);
  const setCookie = response.headers.get("set-cookie") ?? "";
  assert.ok(setCookie.includes(`${SESSION_COOKIE}=${token}`));
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Lax/i);
  assert.match(setCookie, /Path=\//i);
});

test("jsonError maps DomainError, ToolError, ZodError, and unknown errors", async () => {
  const domain = jsonError(
    new DomainError("GATE1_NOT_PASSED", "belum lulus", {
      details: { blockers: ["wajib_kosong:victim.name"] },
    }),
  );
  assert.equal(domain.status, 409);
  assert.deepEqual(await domain.json(), {
    error: {
      code: "GATE1_NOT_PASSED",
      message: "belum lulus",
      details: { blockers: ["wajib_kosong:victim.name"] },
    },
  });

  const approval = jsonError(new DomainError("APPROVAL_REQUIRED", "butuh approval"));
  assert.equal(approval.status, 403);

  const tool = jsonError(new ToolError("delivery_failed", "gagal kirim"));
  assert.equal(tool.status, 502);
  const toolBody = await tool.json();
  assert.equal(toolBody.error.code, "SMTP_FAILED");

  const zodRes = jsonError(
    new z.ZodError([
      { code: "custom", message: "wajib", path: ["consent"], input: undefined },
    ]),
  );
  assert.equal(zodRes.status, 400);
  const zodBody = await zodRes.json();
  assert.equal(zodBody.error.code, "VALIDATION_ERROR");

  const internal = jsonError(new Error("rahasia internal"));
  assert.equal(internal.status, 500);
  const internalBody = await internal.json();
  assert.equal(internalBody.error.code, "INTERNAL_ERROR");
});

test("readJson and parseBody validate empty/invalid/valid bodies", async () => {
  assert.deepEqual(
    await readJson(new Request("http://x", { method: "POST", body: "" })),
    {},
  );
  await assert.rejects(
    () =>
      readJson(
        new Request("http://x", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: "{bad",
        }),
      ),
    (err: unknown) => err instanceof DomainError && err.code === "VALIDATION_ERROR",
  );
  const schema = z.object({ name: z.string().min(1) });
  assert.deepEqual(
    await parseBody(
      new Request("http://x", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Rina", extra: 1 }),
      }),
      schema,
    ),
    { name: "Rina" },
  );
  await assert.rejects(
    () =>
      parseBody(
        new Request("http://x", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: "{}",
        }),
        schema,
      ),
    (err: unknown) => err instanceof DomainError && err.code === "VALIDATION_ERROR",
  );
  // SEC-09: text/plain ditolak 415.
  await assert.rejects(
    () =>
      readJson(
        new Request("http://x", {
          method: "PATCH",
          headers: { "content-type": "text/plain" },
          body: JSON.stringify({ value: "x" }),
        }),
      ),
    (err: unknown) =>
      err instanceof DomainError &&
      err.code === "UNSUPPORTED_MEDIA_TYPE" &&
      err.httpStatus === 415,
  );
  // Body JSON terlalu besar ditolak 413.
  await assert.rejects(
    () =>
      readJson(
        new Request("http://x", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ pad: "x".repeat(140 * 1024) }),
        }),
      ),
    (err: unknown) => err instanceof DomainError && err.httpStatus === 413,
  );
});

test("rate limit can be disabled and resets for tests", () => {
  const prev = process.env.BELA_RATE_LIMIT;
  try {
    process.env.BELA_RATE_LIMIT = "off";
    resetRateLimitForTests();
    const req = new Request("http://x", { headers: { "x-forwarded-for": "1.2.3.4" } });
    for (let i = 0; i < 100; i++) checkRateLimit(req, "create");
    process.env.BELA_RATE_LIMIT = "on";
    resetRateLimitForTests();
    for (let i = 0; i < 10; i++) checkRateLimit(req, "create");
    assert.throws(
      () => checkRateLimit(req, "create"),
      (err: unknown) =>
        err instanceof DomainError &&
        err.code === "RATE_LIMITED" &&
        typeof err.details?.retryAfterSeconds === "number",
    );
    resetRateLimitForTests();
  } finally {
    process.env.BELA_RATE_LIMIT = prev;
    resetRateLimitForTests();
  }
});

test("SEC-04: rate limit tidak bisa diakali dengan memutar token X-Forwarded-For pertama; sesi diutamakan", () => {
  const prev = process.env.BELA_RATE_LIMIT;
  try {
    process.env.BELA_RATE_LIMIT = "on";
    resetRateLimitForTests();
    const a = new Request("http://x", {
      headers: { "x-forwarded-for": "1.1.1.1, 10.0.0.5" },
    });
    const b = new Request("http://x", {
      headers: { "x-forwarded-for": "2.2.2.2, 10.0.0.5" },
    });
    assert.equal(trustedClientIp(a), "10.0.0.5");
    assert.equal(trustedClientIp(b), "10.0.0.5");
    for (let i = 0; i < 10; i++) checkRateLimit(i % 2 === 0 ? a : b, "create");
    assert.throws(
      () => checkRateLimit(b, "create"),
      (err: unknown) =>
        err instanceof DomainError && err.code === "RATE_LIMITED",
    );
    // Bucket sesi: cookie sama, XFF berbeda tetap satu bucket.
    resetRateLimitForTests();
    const token = "a".repeat(64);
    const s1 = new Request("http://x", {
      headers: {
        cookie: `${SESSION_COOKIE}=${token}`,
        "x-forwarded-for": "1.1.1.1",
      },
    });
    const s2 = new Request("http://x", {
      headers: {
        cookie: `${SESSION_COOKIE}=${token}`,
        "x-forwarded-for": "9.9.9.9",
      },
    });
    for (let i = 0; i < 59; i++) checkRateLimit(s1, "upload");
    checkRateLimit(s2, "upload");
    assert.throws(
      () => checkRateLimit(s1, "upload"),
      (err: unknown) => err instanceof DomainError && err.code === "RATE_LIMITED",
    );
    // create tetap dibatasi per IP walau cookie diganti-ganti.
    resetRateLimitForTests();
    for (let i = 0; i < 10; i++) {
      const spoofCookie = new Request("http://x", {
        headers: {
          cookie: `${SESSION_COOKIE}=${String(i).repeat(64)}`,
          "x-forwarded-for": "3.3.3.3",
        },
      });
      checkRateLimit(spoofCookie, "create");
    }
    assert.throws(
      () =>
        checkRateLimit(
          new Request("http://x", {
            headers: {
              cookie: `${SESSION_COOKIE}=${"z".repeat(64)}`,
              "x-forwarded-for": "3.3.3.3",
            },
          }),
          "create",
        ),
      (err: unknown) => err instanceof DomainError && err.code === "RATE_LIMITED",
    );
  } finally {
    process.env.BELA_RATE_LIMIT = prev;
    resetRateLimitForTests();
  }
});

test("SEC-09: assertAllowedOrigin menolak Origin/Referer asing bila APP_BASE_URL diatur", () => {
  const config = { appBaseUrl: "https://bela.example.test" };
  const post = (headers: Record<string, string>) =>
    new Request("http://localhost/api/incidents", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: "{}",
    });
  assert.doesNotThrow(() =>
    assertAllowedOrigin(post({ origin: "https://bela.example.test" }), config),
  );
  assert.doesNotThrow(() =>
    assertAllowedOrigin(
      post({ referer: "https://bela.example.test/room/1" }),
      config,
    ),
  );
  assert.throws(
    () => assertAllowedOrigin(post({ origin: "https://evil.example" }), config),
    (err: unknown) =>
      err instanceof DomainError &&
      err.code === "FORBIDDEN" &&
      err.httpStatus === 403,
  );
  assert.throws(
    () =>
      assertAllowedOrigin(
        post({ referer: "https://evil.example/page" }),
        config,
      ),
    (err: unknown) => err instanceof DomainError && err.code === "FORBIDDEN",
  );
  // Tanpa APP_BASE_URL validasi dilewati; GET tidak dicek.
  assert.doesNotThrow(() =>
    assertAllowedOrigin(post({ origin: "https://evil.example" }), {
      appBaseUrl: null,
    }),
  );
  assert.doesNotThrow(() =>
    assertAllowedOrigin(
      new Request("http://localhost/x", {
        headers: { origin: "https://evil.example" },
      }),
      config,
    ),
  );
});
