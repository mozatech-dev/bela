/**
 * BELA — konfigurasi runtime yang dibaca dari `process.env` setiap pemanggilan.
 *
 * Fungsi ini murni/testable: tidak menyimpan state dan tidak pernah memuat
 * secret asli. Semua nilai default aman untuk mode demo/fixture.
 */

import path from "node:path";

export type RepoDriver = "demo" | "postgres";
export type StorageDriver = "local";
export type ToolMode = "fixture" | "live" | "auto";
export type DeliveryMode = "sandbox" | "live";
export type FollowupChannel = "email_reminder" | "ics_download";

export interface SmtpConfig {
  host: string | null;
  port: number;
  user: string | null;
  password: string | null;
  secure: boolean;
  /** true bila host terisi dan mode live dapat dicoba. */
  configured: boolean;
}

export interface BelaConfig {
  repoDriver: RepoDriver;
  /** Direktori data runtime (absolut). Default: <cwd>/.data */
  dataDir: string;
  databaseUrl: string | null;
  storageDriver: StorageDriver;
  /** Default: <dataDir>/storage */
  storageDir: string;
  toolMode: ToolMode;
  deliveryMode: DeliveryMode;
  demoBankEmail: string;
  followupChannel: FollowupChannel;
  mailFrom: string;
  webriskApiKey: string | null;
  /** Path/URL RDAP opsional; kosong = pakai rdap.org. */
  rdapBaseUrl: string | null;
  /** Origin publik aplikasi (APP_BASE_URL) untuk validasi Origin/Referer. */
  appBaseUrl: string | null;
  smtp: SmtpConfig;
  /** Jalur uji kegagalan sandbox: BELA_SMTP_FORCE_FAIL=1. */
  smtpForceFail: boolean;
}

function nonEmpty(value: string | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function getConfig(
  env: Readonly<Record<string, string | undefined>> = process.env,
): BelaConfig {
  const cwd = env.BELA_CWD?.trim() || process.cwd();
  const dataDir = path.resolve(cwd, nonEmpty(env.BELA_DATA_DIR) ?? ".data");
  const storageDirRaw = nonEmpty(env.BELA_STORAGE_DIR);
  const storageDir = storageDirRaw
    ? path.resolve(cwd, storageDirRaw)
    : path.join(dataDir, "storage");

  const repoDriverRaw =
    nonEmpty(env.BELA_REPO_DRIVER) ?? nonEmpty(env.BELA_STORE);
  const repoDriver: RepoDriver =
    repoDriverRaw === "postgres" ? "postgres" : "demo";

  const toolModeRaw = nonEmpty(env.BELA_TOOL_MODE);
  const toolMode: ToolMode =
    toolModeRaw === "live" || toolModeRaw === "auto" ? toolModeRaw : "fixture";

  const deliveryMode: DeliveryMode =
    nonEmpty(env.BELA_DELIVERY_MODE) === "live" ? "live" : "sandbox";

  const followupRaw = nonEmpty(env.BELA_FOLLOWUP_CHANNEL);
  const followupChannel: FollowupChannel =
    followupRaw === "ics_download" ? "ics_download" : "email_reminder";

  const smtpHost = nonEmpty(env.SMTP_HOST);
  const smtpPortRaw = nonEmpty(env.SMTP_PORT);
  const smtpPort = smtpPortRaw ? Number.parseInt(smtpPortRaw, 10) : 587;
  const port = Number.isFinite(smtpPort) && smtpPort > 0 ? smtpPort : 587;
  const smtpUser = nonEmpty(env.SMTP_USER);
  const smtpPassword = nonEmpty(env.SMTP_PASSWORD);

  return {
    repoDriver,
    dataDir,
    databaseUrl: nonEmpty(env.DATABASE_URL),
    storageDriver: "local",
    storageDir,
    toolMode,
    deliveryMode,
    demoBankEmail:
      nonEmpty(env.BELA_DEMO_BANK_EMAIL) ?? "bank-demo@bela.example.invalid",
    followupChannel,
    mailFrom: nonEmpty(env.MAIL_FROM) ?? "bela-demo@bela.example.invalid",
    webriskApiKey: nonEmpty(env.WEBRISK_API_KEY),
    rdapBaseUrl: nonEmpty(env.RDAP_URL),
    appBaseUrl: nonEmpty(env.APP_BASE_URL),
    smtp: {
      host: smtpHost,
      port,
      user: smtpUser,
      password: smtpPassword,
      secure: port === 465,
      configured: smtpHost !== null,
    },
    smtpForceFail: env.BELA_SMTP_FORCE_FAIL === "1",
  };
}
