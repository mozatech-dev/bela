import { test } from "node:test";
import assert from "node:assert/strict";
import { deteksiDuplikatUnggahan, pesanUploadDitolak } from "./upload";

test("deteksi duplikat dari flag eksplisit berbentuk wajar", () => {
  assert.equal(deteksiDuplikatUnggahan({ duplicate: true }, 201).duplikat, true);
  assert.equal(deteksiDuplikatUnggahan({ duplikat: true }, 201).duplikat, true);
  assert.equal(deteksiDuplikatUnggahan({ isDuplicate: true }, 201).duplikat, true);
  assert.equal(deteksiDuplikatUnggahan({ status: "duplikat" }, 201).duplikat, true);
  assert.equal(deteksiDuplikatUnggahan({ data: { duplikat: true } }, 201).duplikat, true);
  assert.equal(deteksiDuplikatUnggahan({ result: { duplicateOf: "ev_01" } }, 201).duplikat, true);
  const dari = deteksiDuplikatUnggahan({ duplikatDari: "ev_01" }, 201);
  assert.equal(dari.duplikat, true);
  assert.equal(dari.duplikatDari, "ev_01");
});

test("deteksi duplikat dari daftar bukti envelope dan kode error DUP", () => {
  const envelope = {
    bukti: [
      { id: "ev_01", fileName: "chat.png" },
      { id: "ev_02", fileName: "chat-copy.png", duplikatDari: "ev_01" },
    ],
  };
  assert.equal(deteksiDuplikatUnggahan(envelope, 201, "chat-copy.png").duplikat, true);
  assert.equal(deteksiDuplikatUnggahan(envelope, 201, "lain.png").duplikat, false);
  assert.equal(
    deteksiDuplikatUnggahan({ error: { code: "DUPLICATE_FILE" } }, 409).duplikat,
    true,
  );
});

test("status HTTP 200 dari route unggah (duplikat) dikenali sebagai fallback", () => {
  const envelope = { id: "inc_1", status: "memeriksa", bukti: [{ id: "ev_01" }] };
  const dup = deteksiDuplikatUnggahan(envelope, 200, "chat-copy.png");
  assert.equal(dup.duplikat, true);
  assert.equal(dup.alasan, "http-status");
  // 201 adalah unggahan baru -> bukan duplikat.
  const baru = deteksiDuplikatUnggahan(envelope, 201, "chat-baru.png");
  assert.equal(baru.duplikat, false);
  // Flag eksplisit non-duplikat menang atas status 200.
  assert.equal(deteksiDuplikatUnggahan({ duplicate: false }, 200).duplikat, false);
});

test("pesan upload ditolak membedakan status disetujui vs terkirim", () => {
  assert.equal(
    pesanUploadDitolak({
      statusInsiden: "terkirim",
      code: "ILLEGAL_TRANSITION",
      httpStatus: 409,
      message: "Batalkan persetujuan dulu sebelum menambah bukti (status: terkirim).",
    }),
    "Insiden sudah terkirim; bukti tidak dapat ditambah.",
  );
  assert.equal(
    pesanUploadDitolak({
      statusInsiden: "disetujui",
      code: "ILLEGAL_TRANSITION",
      httpStatus: 409,
      message: "Batalkan persetujuan dulu sebelum menambah bukti (status: disetujui).",
    }),
    "Batalkan persetujuan dulu sebelum menambah bukti.",
  );
  assert.equal(
    pesanUploadDitolak({
      statusInsiden: "menunggu",
      code: "ILLEGAL_TRANSITION",
      httpStatus: 409,
      message: "Pesan server lain.",
    }),
    "Pesan server lain.",
  );
  // UI masih menampilkan status lama, tetapi pesan server menyebut status terkirim.
  assert.equal(
    pesanUploadDitolak({
      statusInsiden: "menunggu",
      code: "ILLEGAL_TRANSITION",
      httpStatus: 409,
      message: "Batalkan persetujuan dulu sebelum menambah bukti (status: terkirim).",
    }),
    "Insiden sudah terkirim; bukti tidak dapat ditambah.",
  );
});
