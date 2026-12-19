/**
 * BELA — tipe implementasi tool internal registry.
 */

import type { ZodType } from "zod";

import type { ToolName } from "../contracts/tools";
import type { BelaConfig } from "../config";
import type { ToolExecutionMode, ToolRunContext } from "./context";

export type ToolModeUsed =
  | "fixture"
  | "live"
  | "fixture_fallback"
  | "vision_llm"
  | "mock_vision"
  | "fallback_deterministic"
  | "gagal";

export interface ToolImpl<I = unknown, O = unknown> {
  id: ToolName;
  description: string;
  status: "implemented" | "stub";
  cacheable: boolean;
  cacheTtlMs?: number;
  /** true bila tool punya implementasi live eksternal (RDAP/Web Risk). */
  liveCapable: boolean;
  /** Izinkan fallback fixture pada mode auto (false untuk aksi keluar). */
  autoFallback: boolean;
  inputSchema: ZodType<I>;
  /** Opsional: tentukan mode efektif (mis. smtp.send mengikuti deliveryMode). */
  resolveMode?: (config: BelaConfig) => ToolExecutionMode;
  /** Opsional: laporkan modeUsed dari isi output (mis. mode ekstraksi vision). */
  modeUsedFromOutput?: (output: unknown) => ToolModeUsed | undefined;
  run: (input: I, ctx: ToolRunContext) => Promise<O>;
}
