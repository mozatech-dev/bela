"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { ListChecks, LoaderCircle } from "lucide-react";
import styles from "./StepsProgress.module.css";

export type StepsProgressStep = {
  number?: string;
  title: string;
  description?: string;
  tag?: string;
};

export type StepsProgressProps = {
  /**
   * Judul langkah untuk label rail. Bila kosong, judul dibaca dari artikel
   * langkah di section yang sama (h3 .lp-step-title / aria-label).
   */
  steps?: readonly StepsProgressStep[];
  /**
   * Opsional: bungkus daftar langkah server-rendered. Bila diisi, komponen
   * merender rail di samping children. Bila kosong (pemakaian utama di
   * StepsSection), komponen hanya merender rail sticky untuk slot aside.
   */
  children?: ReactNode;
  className?: string;
};

type Mode = "static" | "active";

const DESKTOP_QUERY = "(min-width: 1024px)";
const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";
const ITEM_SELECTOR =
  "article.lp-step, [data-steps-item], li.lp-step, article[data-step]";

function classNames(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export default function StepsProgress({
  steps,
  children,
  className,
}: StepsProgressProps) {
  const [mode, setMode] = useState<Mode>("static");
  const [active, setActive] = useState(-1);
  const [count, setCount] = useState(steps?.length ?? 0);
  const [titles, setTitles] = useState<string[]>(() =>
    steps ? steps.map((step) => step.title) : []
  );

  const rootRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const stepsRef = useRef(steps);

  const stepsKey = steps ? steps.map((step) => step.title).join("|") : "";

  useEffect(() => {
    stepsRef.current = steps;
    const root = rootRef.current;
    if (!root) return;

    const content = contentRef.current;
    const scope: ParentNode =
      content ?? (root.closest("section") as HTMLElement | null) ?? document;

    let items = Array.from(scope.querySelectorAll<HTMLElement>(ITEM_SELECTOR));
    if (items.length === 0 && !content) {
      items = Array.from(document.querySelectorAll<HTMLElement>(ITEM_SELECTOR));
    }

    const stepsData = stepsRef.current;
    const domTitles = items.map((el) => {
      const heading = el.querySelector("h3, h2");
      if (heading?.textContent?.trim()) return heading.textContent.trim();
      const label = el.getAttribute("aria-label") ?? "";
      return label.replace(/^Langkah\s+\d+\s*:\s*/i, "").trim();
    });

    if (stepsData && stepsData.length > 0) {
      setTitles(
        stepsData.map((step, i) => step.title || domTitles[i] || "")
      );
      setCount(Math.max(stepsData.length, items.length));
    } else {
      setTitles(domTitles);
      setCount(items.length);
    }

    if (items.length === 0 || typeof IntersectionObserver === "undefined") {
      setMode("static");
      setActive(-1);
      return;
    }

    const desktopMq = window.matchMedia(DESKTOP_QUERY);
    const reduceMq = window.matchMedia(REDUCE_QUERY);
    let currentActive = -1;
    let observer: IntersectionObserver | null = null;

    const clearCurrent = () => {
      for (const el of items) el.removeAttribute("aria-current");
    };

    const markCurrent = (index: number) => {
      items.forEach((el, i) => {
        if (i === index) el.setAttribute("aria-current", "step");
        else el.removeAttribute("aria-current");
      });
    };

    const setCurrent = (next: number) => {
      if (next === currentActive) return;
      currentActive = next;
      setActive(next);
      markCurrent(next);
    };

    const compute = () => {
      const vh = window.innerHeight || document.documentElement.clientHeight || 1;
      const mid = vh * 0.5;
      const rects = items.map((el) => el.getBoundingClientRect());

      let next = -1;
      for (let i = 0; i < rects.length; i++) {
        if (rects[i].top <= mid && rects[i].bottom >= mid) {
          next = i;
          break;
        }
      }
      if (next === -1) {
        const firstTop = rects[0]?.top ?? 0;
        const lastBottom = rects[rects.length - 1]?.bottom ?? 0;
        if (firstTop > mid) {
          next = -1;
        } else if (lastBottom < mid) {
          next = rects.length - 1;
        } else {
          next = currentActive;
        }
      }
      setCurrent(next);
    };

    const disconnect = () => {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
    };

    const apply = () => {
      disconnect();
      const canObserve = desktopMq.matches && !reduceMq.matches;
      if (!canObserve) {
        clearCurrent();
        currentActive = -1;
        setActive(-1);
        setMode("static");
        return;
      }
      setMode("active");
      observer = new IntersectionObserver(compute, {
        rootMargin: "-45% 0px -45% 0px",
        threshold: 0,
      });
      for (const el of items) observer.observe(el);
      compute();
    };

    apply();
    desktopMq.addEventListener?.("change", apply);
    reduceMq.addEventListener?.("change", apply);
    window.addEventListener("resize", compute, { passive: true });

    return () => {
      disconnect();
      desktopMq.removeEventListener?.("change", apply);
      reduceMq.removeEventListener?.("change", apply);
      window.removeEventListener("resize", compute);
      clearCurrent();
    };
    // `steps` dibaca lewat stepsRef; `stepsKey` sudah mewakili isi judulnya.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepsKey, children]);

  const dynamic = mode === "active";
  const currentIndex =
    dynamic && active >= 0 && active < count ? active : -1;
  const currentTitle = currentIndex >= 0 ? titles[currentIndex] ?? "" : "";

  let chipText: string;
  if (!dynamic) {
    chipText = "Enam langkah agen";
  } else if (currentIndex < 0) {
    chipText = "Memeriksa…";
  } else if (currentTitle) {
    chipText = `Langkah ${currentIndex + 1} dari ${count} · ${currentTitle}`;
  } else {
    chipText = `Langkah ${currentIndex + 1} dari ${count}`;
  }

  const ChipIcon = dynamic ? LoaderCircle : ListChecks;
  const progress =
    currentIndex >= 0 && count > 1 ? currentIndex / (count - 1) : 0;

  const rail = (
    <div
      className={styles.railCard}
      data-mode={mode}
      data-steps-rail
    >
      <p
        className={classNames(
          styles.statusRow,
          dynamic ? styles.statusDynamic : styles.statusStatic
        )}
      >
        <ChipIcon size={16} strokeWidth={1.75} aria-hidden="true" />
        <span>{chipText}</span>
      </p>
      <p className={styles.caption}>Status insiden: memeriksa</p>
      {dynamic && count > 0 ? (
        <div
          className={styles.track}
          style={{ "--sp-progress": progress } as CSSProperties}
          aria-hidden="true"
        >
          <span className={styles.lineFill} />
          <div className={styles.nodes}>
            {Array.from({ length: count }).map((_, i) => (
              <span
                key={i}
                data-steps-node
                data-active={i === currentIndex ? "true" : undefined}
                data-done={i < currentIndex ? "true" : undefined}
                className={classNames(
                  styles.node,
                  i < currentIndex && styles.nodeDone,
                  i === currentIndex && styles.nodeActive
                )}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );

  if (children) {
    return (
      <div
        ref={rootRef}
        className={classNames(styles.wrap, className)}
        data-mode={mode}
        data-steps-root
      >
        <aside className={styles.railSlot} aria-hidden="true" aria-live="off">
          {rail}
        </aside>
        <div ref={contentRef} className={styles.content} data-steps-content>
          {children}
        </div>
      </div>
    );
  }

  // Pemakaian utama: rail untuk slot aside milik StepsSection (#cara-kerja).
  return (
    <div
      ref={rootRef}
      className={classNames(styles.railSlot, className)}
      aria-hidden="true"
      aria-live="off"
      data-mode={mode}
      data-steps-root
    >
      {rail}
    </div>
  );
}
