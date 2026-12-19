"use client";

import { useEffect, useRef } from "react";
import { CircleCheck } from "./icons";

export default function Toast({
  message,
  onDone,
}: {
  message: string | null;
  onDone: () => void;
}) {
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => onDoneRef.current(), 4000);
    return () => clearTimeout(t);
  }, [message]);

  if (!message) return null;
  return (
    <div className="toast" role="status" aria-live="polite">
      <CircleCheck size={16} />
      <span>{message}</span>
    </div>
  );
}
