"use client";

import { EmbedCodeButton } from "./embed-code-button";
import type { FireAtDistance } from "@/lib/fire-view";
import { countryName, timeAgo, type Locale, type Messages } from "@/lib/i18n";
import type { FireEventProperties } from "@/lib/types";

const MAX_ROWS = 50;

export type Row = { feature: FireAtDistance["feature"]; km: number | null };

export function fireName(fire: FireEventProperties, t: Messages): string {
  return fire.name ?? fire.municipality ?? t.fire.unnamed;
}

export function fireSummary(fire: FireEventProperties, t: Messages, locale: Locale) {
  const area = [...new Set([fire.province, countryName(fire.countryCode, locale)])].filter(
    (part) => part && part !== fire.name,
  );
  return {
    where: [...area, t.fire.lastSeen(timeAgo(fire.lastDetectedAt, locale))].join(", "),
    size: t.fire.detections(
      fire.pointCount.toLocaleString(locale),
      fire.maxFrp == null ? "" : Math.round(fire.maxFrp).toLocaleString(locale),
    ),
  };
}

// Solo un enlace de búsqueda: ni se copia ni se rastrea contenido (ADR-0003).
export function officialSearchUrl(fire: FireEventProperties, t: Messages, locale: Locale): string {
  const place = [fire.municipality ?? fire.name, fire.province, countryName(fire.countryCode, locale)].filter(Boolean).join(" ");
  return `https://www.google.com/search?q=${encodeURIComponent(t.fire.officialQuery(place))}`;
}

export function FireList({
  t,
  locale,
  rows,
  selectedId,
  onSelect,
}: {
  t: Messages;
  locale: Locale;
  rows: Row[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {rows.slice(0, MAX_ROWS).map(({ feature: { properties: fire }, km }) => {
        const { where, size } = fireSummary(fire, t, locale);
        const selected = fire.id === selectedId;
        const active = fire.status === "active";
        return (
          <li key={fire.id} className={selected ? "bg-hover" : ""}>
            <button
              type="button"
              aria-pressed={selected}
              onClick={() => onSelect(fire.id)}
              className="block w-full px-4 py-3 text-left text-[13px]/5 text-ink-soft hover:bg-hover"
            >
              <span className="flex justify-between gap-2">
                <span className="text-[15px] font-medium text-ink">{fireName(fire, t)}</span>{" "}
                <span title={active ? t.fire.activeHelp : t.fire.inactiveHelp} className={active ? "text-fire" : ""}>
                  {active ? t.fire.active : t.fire.inactive}
                </span>
              </span>{" "}
              <span className="block">{where}</span>{" "}
              <span className="block">
                {size}
                {km !== null && `, ${t.fire.away(Math.round(km).toLocaleString(locale))}`}
              </span>
            </button>
            {selected && (
              <div className="px-4 pb-3 text-[13px]">
                <a
                  href={officialSearchUrl(fire, t, locale)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link flex min-h-11 items-center"
                >
                  {t.fire.official}
                </a>
                {/* El widget de /embed solo enseña España. */}
                {fire.countryCode === "ES" && <EmbedCodeButton t={t.embed} fireId={fire.id} label={t.embed.fire} />}
              </div>
            )}
          </li>
        );
      })}
      {rows.length > MAX_ROWS && <li className="p-4 text-[13px] text-ink-soft">{t.list.more(String(MAX_ROWS))}</li>}
    </ul>
  );
}
