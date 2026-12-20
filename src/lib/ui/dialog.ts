/**
 * BELA — helper murni untuk perilaku modal/dialog (L06-01).
 *
 * Dialog menutup lewat backdrop dengan `onClick` (bukan `onMouseDown`) agar
 * fokus default mousedown browser tidak berpindah ke <body> setelah dialog
 * di-unmount. `onMouseDown` backdrop memanggil preventDefault() dan menandai
 * bahwa penekanan dimulai di backdrop.
 */

export function mulaiTutupBackdrop(evTargetSama: boolean): boolean {
  return evTargetSama;
}

export function harusTutupBackdrop(params: {
  targetSama: boolean;
  mulaiDiBackdrop: boolean;
  disableClose: boolean;
}): boolean {
  return params.targetSama && params.mulaiDiBackdrop && !params.disableClose;
}

export interface ElemenFokus {
  isConnected: boolean;
  focus: (options?: { preventScroll?: boolean }) => void;
}

/** Pulihkan fokus ke elemen pemicu bila masih terpasang di dokumen. */
export function pulihkanFokusDialog(el: ElemenFokus | null): boolean {
  if (!el || !el.isConnected) return false;
  try {
    el.focus({ preventScroll: true });
    return true;
  } catch {
    return false;
  }
}

/** Fallback setelah unmount: fokus ulang bila fokus jatuh ke <body>. */
export function perluFokusUlang(
  activeElement: unknown,
  body: unknown,
  target: ElemenFokus | null,
): boolean {
  if (!target || !target.isConnected) return false;
  return activeElement === body || activeElement === null || activeElement === undefined;
}
