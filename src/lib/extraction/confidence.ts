/**
 * Ambang confidence kontrak ekstraksi v1.0 (dikunci di G1).
 *
 * Label UI (UX-FLOW §3.6 / §10):
 *   Tinggi : >= 0.85
 *   Sedang : 0.70 - 0.84
 *   Rendah : < 0.70 (wajib dikonfirmasi manusia; field wajib memicu ask-back)
 *
 * Ekstraksi otomatis tidak pernah mengeluarkan 1.0; batas atasnya 0.98
 * (parser eksplisit) dan 0.95 (user_input).
 */

export const CONFIDENCE_HIGH_MIN = 0.85;
export const CONFIDENCE_MEDIUM_MIN = 0.70;
export const ASK_BACK_THRESHOLD = 0.70;
export const MAX_AUTO_CONFIDENCE = 0.98;
export const USER_INPUT_CONFIDENCE = 0.95;
export const FALLBACK_CONFIDENCE_CAP = 0.70;

export type ConfidenceBand = "tinggi" | "sedang" | "rendah";

export function confidenceBand(confidence: number): ConfidenceBand {
  if (confidence >= CONFIDENCE_HIGH_MIN) return "tinggi";
  if (confidence >= CONFIDENCE_MEDIUM_MIN) return "sedang";
  return "rendah";
}

export function requiresHumanConfirmation(confidence: number): boolean {
  return confidence < ASK_BACK_THRESHOLD;
}

export function capConfidence(confidence: number, viaFallback: boolean): number {
  const cap = viaFallback ? FALLBACK_CONFIDENCE_CAP : MAX_AUTO_CONFIDENCE;
  return Math.round(Math.min(confidence, cap) * 100) / 100;
}

/** Bulatkan ke 2 desimal (konsisten dengan kontrak/JSON). */
export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
