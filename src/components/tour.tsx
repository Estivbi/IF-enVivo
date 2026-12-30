"use client";

import { useEffect, useRef, useState } from "react";
import type { Messages } from "@/lib/i18n";

export function Tour({ t, onClose }: { t: Messages["tour"]; onClose: () => void }) {
  const [step, setStep] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const { title, text } = t.steps[step];
  const last = step === t.steps.length - 1;

  useEffect(() => ref.current?.focus(), [step]);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={t.label}
      tabIndex={-1}
      className="absolute bottom-4 left-4 right-4 z-10 rounded bg-action p-5 text-white outline-none sm:right-auto sm:w-90"
    >
      <p className="text-sm text-action-soft">{t.step(String(step + 1), String(t.steps.length))}</p>
      <h2 className="mt-1.5 text-xl/6 font-semibold">{title}</h2>
      <p className="mt-2.5 text-[15px]/6">{text}</p>
      <div className="mt-4 flex items-center justify-between">
        <button type="button" className="btn border-white" onClick={() => (last ? onClose() : setStep(step + 1))}>
          {last ? t.done : t.next}
        </button>
        {!last && (
          <button type="button" className="min-h-11 px-1 text-sm underline underline-offset-4" onClick={onClose}>
            {t.skip}
          </button>
        )}
      </div>
    </div>
  );
}
