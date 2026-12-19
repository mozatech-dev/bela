import test from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";

import { DomainError } from "../orchestrator/errors";
import { ToolError } from "../tools";
import {
  checkRateLimit,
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
    () => readJson(new Request("http://x", { method: "POST", body: "{bad" })),
    (err: unknown) => err instanceof DomainError && err.code === "VALIDATION_ERROR",
  );
  const schema = z.object({ name: z.string().min(1) });
  assert.deepEqual(
    await parseBody(
      new Request("http://x", { method: "POST", body: JSON.stringify({ name: "Rina", extra: 1 }) }),
      schema,
    ),
    { name: "Rina" },
  );
  await assert.rejects(
    () => parseBody(new Request("http://x", { method: "POST", body: "{}" }), schema),
    (err: unknown) => err instanceof DomainError && err.code === "VALIDATION_ERROR",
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
    for (let i = 0; i < 30; i++) checkRateLimit(req, "create");
    assert.throws(
      () => checkRateLimit(req, "create"),
      (err: unknown) => err instanceof DomainError && err.code === "RATE_LIMITED",
    );
    resetRateLimitForTests();
  } finally {
    process.env.BELA_RATE_LIMIT = prev;
    resetRateLimitForTests();
  }
});
