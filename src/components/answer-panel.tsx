import { emergencyNumber, NEARBY_KM, type Answer } from "@/lib/fire-view";
import { timeAgo, type Locale, type Messages } from "@/lib/i18n";
import type { FireEventFeature } from "@/lib/types";

export type AnswerState = { status: "loading" } | { status: "failed" } | { status: "done"; answer: Answer | null };

export function AnswerPanel({
  t,
  locale,
  place,
  countryCode,
  state,
  nameOf,
  onClose,
}: {
  t: Messages["answer"];
  locale: Locale;
  place: string;
  countryCode: string | null;
  state: AnswerState;
  nameOf: (fire: FireEventFeature) => string;
  onClose: () => void;
}) {
  const km = (value: number) => Math.round(value).toLocaleString(locale);
  const emergency = emergencyNumber(countryCode);
  const answer = state.status === "done" ? state.answer : null;
  const seen = answer ? timeAgo(answer.nearest.feature.properties.lastDetectedAt, locale) : "";

  return (
    <section
      aria-label={t.label}
      className="absolute inset-x-0 bottom-[132px] z-10 h-[40%] overflow-y-auto border-t border-line bg-white px-5 py-2 lg:inset-x-auto lg:bottom-0 lg:right-0 lg:top-[116px] lg:h-auto lg:w-95 lg:border-l lg:border-t-0 lg:py-3"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-medium text-ink-mid">{t.question(place)}</h2>
        <button type="button" onClick={onClose} className="link min-h-11 shrink-0 text-sm">
          {t.close}
        </button>
      </div>
      <div aria-live="polite" className="space-y-3 text-[15px]/6 text-ink-mid">
        {state.status === "loading" && <p>{t.loading}</p>}
        {state.status === "failed" && <p>{t.failed}</p>}
        {state.status === "done" && !answer && <p className="text-xl/7 font-semibold text-ink">{t.nothing}</p>}
        {answer?.close && (
          <>
            <p>
              <strong className="block whitespace-nowrap text-6xl font-semibold tracking-tighter text-ink">{km(answer.nearest.km)} km</strong>{" "}
              <span className="mt-1.5 block text-ink">{t.from(place, nameOf(answer.nearest.feature))}</span>
            </p>
            <p>
              {t.seen(seen)} {answer.next && t.next(km(answer.next.km), nameOf(answer.next.feature))}
            </p>
          </>
        )}
        {answer && !answer.close && (
          <>
            <p className="text-3xl/9 font-semibold tracking-tight text-ink">{t.none(String(NEARBY_KM), place)}</p>
            <p>
              {t.nearest(km(answer.nearest.km), nameOf(answer.nearest.feature), seen)} {t.limits}
            </p>
          </>
        )}
        {/* Sin país todavía, se espera: un lector de pantalla no debe anunciar dos números. */}
        {(countryCode || state.status !== "loading") && (
          <p className="font-medium text-fire">{emergency ? t.emergency(emergency) : t.emergencyLocal}</p>
        )}
      </div>
    </section>
  );
}
