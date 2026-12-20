/**
 * BELA — hook instrumentasi Next.js: menjalankan penjadwal retensi 24 jam
 * in-process saat server produksi (`npm start`/Railway) mulai, tanpa
 * memblokir request atau memerlukan service worker terpisah. Aman saat build
 * dan test (runtime nodejs, fase build dilewati, timer unref).
 */

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const phase = process.env.NEXT_PHASE ?? "";
  if (phase.includes("build") || process.env.NODE_ENV === "test") return;
  if (process.env.BELA_RETENTION_DISABLED === "1" || process.env.BELA_RETENTION_DISABLED === "true") {
    return;
  }
  const { startInProcessRetention } = await import(
    "./lib/orchestrator/retention-scheduler"
  );
  startInProcessRetention();
}
