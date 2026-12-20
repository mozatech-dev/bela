import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import {
  ApiError,
  apiRequest,
  daftarBlockerGerbang1,
  patchFact,
  petakanErrorApi,
  tebakJenisBukti,
  validasiFileBukti,
} from "./api";

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

function mockFetch(handler: (url: string, init?: RequestInit) => Promise<Response> | Response) {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input.toString();
    return handler(url, init);
  }) as typeof fetch;
}

test("apiRequest sukses mengembalikan JSON dan mengirim credentials same-origin", async () => {
  let captured: RequestInit | undefined;
  mockFetch((url, init) => {
    captured = init;
    return new Response(JSON.stringify({ id: "inc_1", status: "menunggu" }), {
      status: 201,
      headers: { "content-type": "application/json" },
    });
  });
  const data = await apiRequest<{ id: string }>("/api/incidents", {
    method: "POST",
    json: { consent: true },
  });
  assert.equal(data.id, "inc_1");
  assert.equal(captured?.credentials, "same-origin");
  assert.equal(captured?.method, "POST");
  assert.equal(captured?.body, JSON.stringify({ consent: true }));
});

test("apiRequest memetakan error seragam { error: { code, message, details } }", async () => {
  mockFetch(
    () =>
      new Response(
        JSON.stringify({
          error: {
            code: "GATE1_NOT_PASSED",
            message: "Gerbang 1 belum lulus",
            details: { blockers: ["victim.name"] },
          },
        }),
        { status: 409, headers: { "content-type": "application/json" } },
      ),
  );
  await assert.rejects(
    () => apiRequest("/api/incidents/x/approve", { method: "POST", json: {} }),
    (err: unknown) => {
      assert.ok(err instanceof ApiError);
      assert.equal(err.status, 409);
      assert.equal(err.code, "GATE1_NOT_PASSED");
      assert.deepEqual(err.details, { blockers: ["victim.name"] });
      return true;
    },
  );
});

test("apiRequest mengisi kode dari status HTTP bila body bukan JSON", async () => {
  mockFetch(() => new Response("Not Found", { status: 404 }));
  await assert.rejects(
    () => apiRequest("/api/incidents/hilang"),
    (err: unknown) => {
      assert.ok(err instanceof ApiError);
      assert.equal(err.status, 404);
      assert.equal(err.code, "NOT_FOUND");
      return true;
    },
  );
});

test("apiRequest memetakan kegagalan jaringan ke NETWORK_ERROR", async () => {
  mockFetch(() => Promise.reject(new TypeError("Failed to fetch")));
  await assert.rejects(
    () => apiRequest("/api/incidents"),
    (err: unknown) => {
      assert.ok(err instanceof ApiError);
      assert.equal(err.code, "NETWORK_ERROR");
      assert.equal(err.isNetwork, true);
      return true;
    },
  );
});

test("apiRequest memetakan timeout ke TIMEOUT", async () => {
  mockFetch(
    (_url, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("Aborted", "AbortError"));
        });
      }),
  );
  await assert.rejects(
    () => apiRequest("/api/incidents", { timeoutMs: 10 }),
    (err: unknown) => {
      assert.ok(err instanceof ApiError);
      assert.equal(err.code, "TIMEOUT");
      return true;
    },
  );
});

test("petakanErrorApi menghasilkan pesan jujur Bahasa Indonesia dan bolehCobaLagi", () => {
  const sesi = petakanErrorApi(new ApiError({ status: 401, code: "SESSION_INVALID" }));
  assert.match(sesi.pesan, /Sesi Anda/);
  assert.equal(sesi.bolehCobaLagi, false);

  const habis = petakanErrorApi(
    new ApiError({ status: 410, code: "INCIDENT_EXPIRED", message: "expired" }),
  );
  assert.match(habis.judul, /berakhir/);
  assert.match(habis.pesan, /24 jam/);

  const notFound = petakanErrorApi(new ApiError({ status: 404, code: "NOT_FOUND" }));
  assert.match(notFound.judul, /tidak ditemukan/);

  const smtp = petakanErrorApi(
    new ApiError({ status: 502, code: "SMTP_FAILED", message: "SMTP timeout" }),
  );
  assert.match(smtp.pesan, /SMTP timeout/);
  assert.equal(smtp.bolehCobaLagi, true);

  const net = petakanErrorApi(new ApiError({ code: "NETWORK_ERROR" }));
  assert.match(net.pesan, /Koneksi/);

  const unknown = petakanErrorApi(new Error("boom"));
  assert.match(unknown.pesan, /Coba lagi|belum berhasil/);
  assert.equal(petakanErrorApi(new ApiError({ status: 413, code: "UPLOAD_TOO_LARGE" })).kode, "UPLOAD_TOO_LARGE");
});

test("validasiFileBukti menolak format salah, terlalu besar, dan berkas kosong", () => {
  assert.equal(
    validasiFileBukti({ name: "chat.png", type: "image/png", size: 420 * 1024 }).ok,
    true,
  );
  assert.equal(
    validasiFileBukti({ name: "mutasi.pdf", type: "application/pdf", size: 1024 }).ok,
    true,
  );
  const format = validasiFileBukti({ name: "virus.exe", type: "application/octet-stream", size: 10 });
  assert.equal(format.ok, false);
  if (!format.ok) assert.match(format.alasan, /tidak bisa dibaca/);
  const besar = validasiFileBukti({ name: "besar.jpg", type: "image/jpeg", size: 11 * 1024 * 1024 });
  assert.equal(besar.ok, false);
  if (!besar.ok) assert.match(besar.alasan, /10 MB/);
  const kosong = validasiFileBukti({ name: "kosong.png", type: "image/png", size: 0 });
  assert.equal(kosong.ok, false);
});

test("tebakJenisBukti memakai nama berkas", () => {
  assert.equal(tebakJenisBukti("ktp-rina.jpg"), "ktp");
  assert.equal(tebakJenisBukti("bukti-transfer-14des.jpg"), "bukti_transfer");
  assert.equal(tebakJenisBukti("mutasi-bca.pdf"), "mutasi");
  assert.equal(tebakJenisBukti("chat-1.png"), "screenshot_chat");
  assert.equal(tebakJenisBukti("foto.jpg"), undefined);
});

test("petakanErrorApi GATE1_NOT_PASSED menampilkan blockers yang dapat dibaca", () => {
  const mapped = petakanErrorApi(
    new ApiError({
      status: 409,
      code: "GATE1_NOT_PASSED",
      message: "Gerbang 1 belum lulus; lengkapi/koreksi fakta wajib dan jawab pertanyaan tinggi.",
      details: {
        blockers: [
          "wajib_kosong:victim.name",
          "pertanyaan_tinggi_terbuka:8",
          "low_confidence:incident.lossAmount",
        ],
      },
    }),
  );
  assert.match(mapped.pesan, /Nama pelapor belum ada/);
  assert.match(mapped.pesan, /8 pertanyaan wajib masih menunggu jawaban/);
  assert.match(mapped.pesan, /Nominal kerugian berkeyakinan rendah/);
  assert.equal(mapped.blockers?.length, 3);
  assert.deepEqual(daftarBlockerGerbang1({ wajibKonflik: ["incident.lossAmount"] }), [
    "Nominal kerugian perlu Anda pilih",
  ]);
});

test("patchFact mengirim optionIndex sesuai kontrak PATCH /facts", async () => {
  let captured: string | undefined;
  mockFetch((_url, init) => {
    captured = typeof init?.body === "string" ? init.body : undefined;
    return new Response(JSON.stringify({ id: "inc_1", status: "menunggu" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  });
  await patchFact("inc_1", "incident.lossAmount", { value: 1500000, optionIndex: 1 });
  assert.deepEqual(JSON.parse(captured ?? "{}"), { optionIndex: 1, value: 1500000 });
  await patchFact("inc_1", "incident.lossAmount", { optionIndex: 0 });
  assert.deepEqual(JSON.parse(captured ?? "{}"), { optionIndex: 0 });
});
