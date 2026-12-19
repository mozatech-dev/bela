# Sprint 2 — Bukti & deliverable (mulai setelah alur inti jalan → G3 · 2 Jan 2027)

Gerbang **G3 · 2 Jan**: semua deliverable resmi versi pertama sudah ada.

Acuan: [README.md](../README.md), memo di [docs/BELA_Memo_Keputusan_Tim.pdf](BELA_Memo_Keputusan_Tim.pdf), [docs/DELIVERABLES.md](DELIVERABLES.md), [docs/RUBRIC-AUDIT.md](RUBRIC-AUDIT.md).

## Deliverable & pemilik

| Deliverable | Pemilik utama | Pendukung | Target |
|---|---|---|---|
| Proposal teknis (PDF ≤ 10 halaman) | BELA QA | Backend, Frontend, AI, Vibe coder | G3 · 2 Jan |
| Poster 4:5 + QR (1080×1350, QR ke URL publik) | BELA Frontend | QA (cek klaim), owner (identitas tim) | G3 · 2 Jan |
| Repo publik + README 9 bagian | BELA QA + BELA Backend | semua | G3 · 2 Jan |
| Deployment publik tanpa login (Railway) hidup sampai 19 Jan 2027 | BELA Backend | owner (akun/login), QA (smoke) | G2 → G3 |
| Video demo 90–180 detik, satu take, 720p+ | BELA QA (skrip) + owner/operator | Frontend, Backend | draf G3, final G4 |
| Surat orisinalitas + deklarasi AI | BELA QA | owner/ketua (tanda tangan) | G3 · 2 Jan |
| Laporan evaluasi ekstraksi 10 kasus | BELA AI | QA | G3 · 2 Jan |
| 10 latihan alur inti + perbaikan bug | BELA QA | semua | G3 → G4 |

## Fokus sprint

1. **Railway ditetapkan sebagai platform deployment** (owner, 19 Des). Backend menyiapkan konfigurasi: start menghormati `PORT`, healthcheck `/api/health`, migrasi + seed saat start/one-off, volume storage (`/data`), env tanpa secret di repo. Owner login/buat project; jangan kirim token di chat.
2. **Kumpulkan bukti** dari alur nyata (screenshot layar review asli setelah G2, URL publik, log smoke test, hasil 10 kasus uji) untuk proposal, poster, dan video.
3. **README 9 bagian** sesuai daftar yang disetujui di `docs/DELIVERABLES.md` §3; repo publik, CI hijau, lisensi, atribusi AI, data sintetis berlabel.
4. **Audit klaim & rubrik**: tidak ada kalimat terlarang; setiap klaim punya bukti.
5. **Poster** identitas tim diisi owner; QR diuji pindai setelah URL publik hidup.
6. **Video** direkam satu take dari alur penuh (unggah → 6 langkah → 2 gerbang → 3 dokumen → Setujui → kirim), tanpa potongan; skrip disiapkan QA.

## Aturan koordinasi

- Repo kerja `/opt/data/bela`; jangan commit ke `main` — Vibe coder yang commit.
- `package.json`, `package-lock.json`, konfigurasi deploy, `.env.example`, CI milik **BELA Backend**.
- Jangan menaruh secret, token, kredensial, atau data pribadi asli di repo. Semua data demo sintetis berlabel.
- Jangan mengklaim deliverable selesai bila belum ada file/URL/bukti nyata; catat status di `docs/DELIVERABLES.md`.
