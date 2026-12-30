"use client";

import { useId, useState } from "react";
import type { Messages } from "@/lib/i18n";

export function EmbedCodeButton({ t, fireId, label }: { t: Messages["embed"]; fireId?: string; label: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const panelId = useId();

  function snippet() {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const src = fireId ? `${origin}/embed?id=${fireId}` : `${origin}/embed`;
    return `<iframe src="${src}" width="600" height="450" style="border:0" loading="lazy" title="Mapa de incendios FOCOS"></iframe>`;
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(snippet());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API can be blocked (permissions, non-secure context) — the
      // textarea below stays selectable so the user can still copy by hand.
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className="link min-h-11 text-left text-[13px]"
      >
        {label}
      </button>
      {open && (
        <div
          id={panelId}
          className="mt-1 rounded border border-line bg-white p-2"
        >
          <textarea
            readOnly
            value={snippet()}
            onFocus={(e) => e.currentTarget.select()}
            rows={3}
            aria-label={t.code}
            className="w-full resize-none rounded border border-field p-1.5 font-mono text-xs text-ink"
          />
          <button
            type="button"
            onClick={copy}
            className="btn btn-main mt-1.5"
          >
            {copied ? t.copied : t.copy}
          </button>
        </div>
      )}
    </div>
  );
}
