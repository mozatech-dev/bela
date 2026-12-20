import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { bersihkanPelapor, validasiPelapor } from "./pelapor";
import { createIncident } from "./api";

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("pelapor opsional: kosong selalu valid dan tidak menghasilkan field", () => {
  assert.deepEqual(validasiPelapor({}), {});
  assert.deepEqual(validasiPelapor({ name: "  ", phone: " ", email: "" }), {});
  assert.deepEqual(bersihkanPelapor({ name: " Rina ", phone: " 0812-0000-0001 ", email: " " }), {
    name: "Rina",
    phone: "0812-0000-0001",
  });
});

test("validasi ringan telepon dan email hanya saat diisi", () => {
  assert.equal(validasiPelapor({ phone: "0812-0000-0001" }).phone, undefined);
  assert.equal(validasiPelapor({ phone: "+62 812 0000 0001" }).phone, undefined);
  assert.match(validasiPelapor({ phone: "12" }).phone ?? "", /8–15 digit/);
  assert.match(validasiPelapor({ phone: "abcdefghij" }).phone ?? "", /hanya angka/);
  assert.equal(validasiPelapor({ email: "rina@contoh.id" }).email, undefined);
  assert.match(validasiPelapor({ email: "bukan-email" }).email ?? "", /Format email/);
  assert.match(validasiPelapor({ name: "x".repeat(121) }).name ?? "", /120 karakter/);
});

test("createIncident mengirim victim hanya berisi field yang diisi dan di-trim", async () => {
  const bodies: string[] = [];
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    bodies.push(typeof init?.body === "string" ? init.body : "");
    return new Response(JSON.stringify({ id: "inc_1" }), {
      status: 201,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;

  await createIncident(true, { name: " Rina ", phone: "", email: " rina@contoh.id " });
  await createIncident(true, { name: "  ", phone: " ", email: "" });
  await createIncident(true);

  assert.deepEqual(JSON.parse(bodies[0]), {
    consent: true,
    victim: { name: "Rina", email: "rina@contoh.id" },
  });
  assert.deepEqual(JSON.parse(bodies[1]), { consent: true });
  assert.deepEqual(JSON.parse(bodies[2]), { consent: true });
});
