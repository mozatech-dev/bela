"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "./icons";
import {
  harusTutupBackdrop,
  perluFokusUlang,
  pulihkanFokusDialog,
} from "@/lib/ui/dialog";

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface DialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  disableClose?: boolean;
  maxWidth?: number;
}

export default function Dialog({
  title,
  onClose,
  children,
  disableClose = false,
  maxWidth = 560,
}: DialogProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const backdropDownRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const disableCloseRef = useRef(disableClose);

  useEffect(() => {
    onCloseRef.current = onClose;
    disableCloseRef.current = disableClose;
  }, [onClose, disableClose]);

  useEffect(() => {
    restoreRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const focusTarget =
      dialog.querySelector<HTMLElement>("[data-autofocus]") ??
      dialog.querySelector<HTMLElement>(FOCUSABLE) ??
      dialog;
    focusTarget.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        if (!disableCloseRef.current) {
          ev.preventDefault();
          onCloseRef.current();
        }
        return;
      }
      if (ev.key !== "Tab") return;
      const focusables = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => !el.hasAttribute("disabled") && el.getAttribute("aria-hidden") !== "true",
      );
      if (focusables.length === 0) {
        ev.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (ev.shiftKey) {
        if (active === first || !dialog.contains(active)) {
          ev.preventDefault();
          last.focus();
        }
      } else if (active === last || !dialog.contains(active)) {
        ev.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      const restore = restoreRef.current;
      pulihkanFokusDialog(restore);
      // Fallback: sebagian browser memindahkan fokus ke <body> setelah
      // unmount (mis. klik backdrop); pulihkan lagi di frame berikutnya.
      if (typeof requestAnimationFrame === "function") {
        requestAnimationFrame(() => {
          if (
            perluFokusUlang(
              document.activeElement,
              document.body,
              restore,
            )
          ) {
            pulihkanFokusDialog(restore);
          }
        });
      }
    };
  }, []);

  return (
    <div
      className="dialog-backdrop"
      onMouseDown={(ev) => {
        const targetSama = ev.target === ev.currentTarget;
        if (targetSama) {
          // Cegah browser memindahkan fokus ke <body> sebelum/ketika dialog
          // ditutup oleh klik backdrop.
          ev.preventDefault();
        }
        backdropDownRef.current = targetSama;
      }}
      onClick={(ev) => {
        const tutup = harusTutupBackdrop({
          targetSama: ev.target === ev.currentTarget,
          mulaiDiBackdrop: backdropDownRef.current,
          disableClose,
        });
        backdropDownRef.current = false;
        if (tutup) {
          ev.preventDefault();
          onClose();
        }
      }}
    >
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        ref={dialogRef}
        tabIndex={-1}
        style={maxWidth !== 560 ? { maxWidth } : undefined}
      >
        <div className="dialog-head">
          <h2 id={titleId}>{title}</h2>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            aria-label="Tutup dialog"
            onClick={onClose}
            disabled={disableClose}
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
