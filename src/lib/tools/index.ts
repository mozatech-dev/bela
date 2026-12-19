/**
 * BELA — entry point tool layer (Phase 1).
 */

export { TOOLS, executeTool, redactToolInput, toolCacheKey, ToolError } from "./registry";
export { visionExtractTool, resolveFixtureHint, buildEffectiveVisionInput } from "./vision.extract";
export type {
  ToolExecutionResult,
  ToolFailure,
  ToolInputMap,
  ToolModeUsed,
  ToolOutputMap,
  ToolSuccess,
} from "./registry";

export { TOOL_NAMES, isToolName } from "../contracts/tools";
export type {
  CalendarScheduleInput,
  CalendarScheduleOutput,
  LaporanSearchInput,
  LaporanSearchOutput,
  PdfRenderInput,
  PdfRenderOutput,
  RdapLookupInput,
  RdapLookupOutput,
  SmtpSendInput,
  SmtpSendOutput,
  ToolName,
  VisionExtractInput,
  VisionExtractOutput,
  WebriskLookupInput,
  WebriskLookupOutput,
} from "../contracts/tools";

export type { ObjectStorage } from "../storage/storage";
export type { BelaRepository } from "../db/repository";
export type { ToolContext, ToolExecutionMode, ToolRunContext } from "./context";
export type { ToolImpl } from "./tool";
export type {
  ToolErrorCode,
  ToolErrorShape,
} from "./errors";

export {
  buildDocumentContent,
  buildDocumentSummary,
  buildRingkasanTigaPoin,
  buildTeksWhatsapp,
  buildDocumentTitle,
  documentText,
} from "./document-text";
export type {
  DocumentSummary,
  DocumentTextContent,
  PdfRenderSnapshot,
} from "./document-text";
export { buildIcs } from "./calendar.schedule";
export {
  fixtureRdapLookup,
  liveRdapLookup,
  normalizeDomain,
} from "./rdap.lookup";
export { fixtureWebriskLookup, liveWebriskLookup } from "./webrisk.lookup";
export { LAPORAN_DISCLAIMER } from "./laporan.search";
export {
  isSandboxAllowedRecipient,
  normalizeEmail,
} from "./smtp.send";
