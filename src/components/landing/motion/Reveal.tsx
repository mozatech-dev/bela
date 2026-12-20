"use client";

import { useEffect, useRef, type CSSProperties, type ElementType, type ReactNode } from "react";
import styles from "./Reveal.module.css";

export type RevealProps = {
  children: ReactNode;
  /** Elemen pembungkus; default "div". */
  as?: ElementType;
  /** Jeda stagger dalam ms (0–240 disarankan). */
  delay?: number;
  className?: string;
};

/**
 * Reveal ringan sekali jalan: hanya opacity + translateY(12px), 240ms,
 * easing cubic-bezier(0.2, 0, 0, 1). Elemen yang sudah terlihat saat mount
 * tidak disembunyikan (LCP aman). prefers-reduced-motion atau tanpa
 * IntersectionObserver → konten langsung terlihat, observer tidak dibuat.
 */
export default function Reveal({
  children,
  as: Tag = "div",
  delay = 0,
  className,
}: RevealProps) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduce.matches) return;

    const vh = window.innerHeight || document.documentElement.clientHeight || 1;
    const rect = el.getBoundingClientRect();
    // Konten yang sudah tampil (termasuk kandidat LCP) tidak disentuh.
    if (rect.top <= vh * 0.92) return;

    el.classList.add(styles.pre);
    let done = false;

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !done) {
            done = true;
            el.classList.add(styles.in);
            io.disconnect();
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );
    io.observe(el);

    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        el.classList.remove(styles.pre, styles.in);
        io.disconnect();
      }
    };
    reduce.addEventListener?.("change", onChange);

    return () => {
      io.disconnect();
      reduce.removeEventListener?.("change", onChange);
      el.classList.remove(styles.pre, styles.in);
    };
  }, []);

  const style = delay
    ? ({ "--rv-delay": `${delay}ms` } as CSSProperties)
    : undefined;

  const Comp = Tag as ElementType;

  return (
    <Comp
      ref={ref as never}
      className={className}
      style={style}
      data-reveal=""
    >
      {children}
    </Comp>
  );
}
