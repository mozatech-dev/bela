/**
 * BELA — konteks eksekusi tool yang diinjeksi (repository, storage, config,
 * jam, dan opsional insiden untuk pencatatan tool_calls/audit).
 */

import type { BelaConfig } from "../config";
import type { IncidentRecord } from "../domain/types";
import type { BelaRepository } from "../db/repository";
import type { ObjectStorage } from "../storage/storage";

export type ToolExecutionMode = "fixture" | "live";

export interface ToolContext {
  repo: BelaRepository;
  storage: ObjectStorage;
  config: BelaConfig;
  now: () => Date;
  /** Insiden aktif; bila ada, panggilan tool dicatat ke toolCalls + audit. */
  incident?: IncidentRecord;
  /** Opsional untuk korelasi run/step. */
  runId?: string;
  stepNo?: number;
  /** Opsional untuk pdf.render: override documentId/version (test/determinisme). */
  documentId?: string;
  version?: number;
}

export interface ToolRunContext extends ToolContext {
  /** Mode terpilih untuk eksekusi ini (fixture|live). */
  mode: ToolExecutionMode;
}
