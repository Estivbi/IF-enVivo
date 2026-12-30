import { flameScale } from "@/lib/fire-view";
import type { Messages } from "@/lib/i18n";

const PATH =
  "M22 54C11 54 5 47 5 37C5 29 10 25 12 17C15 20 16.5 23 17 27C20 20 18 11 24 2C25 13 39 21 39 37C39 47 33 54 22 54Z";
const LAYERS = [
  ["#d9380b", 1],
  ["#f97316", 0.7],
  ["#ffd34d", 0.4],
] as const;

export function FlameKey({ t }: { t: Messages["key"] }) {
  return (
    <div className="border-t border-line px-4 py-3 text-[13px]/5 text-ink-mid">
      <div className="mb-1.5 flex items-end gap-1.5">
        {[3, 15, 30].map((count) => (
          <svg key={count} viewBox="0 0 44 58" width={20 * flameScale(count)} aria-hidden="true">
            {LAYERS.map(([fill, scale]) => (
              <path key={fill} d={PATH} fill={fill} transform={`translate(22 54) scale(${scale}) translate(-22 -54)`} />
            ))}
          </svg>
        ))}
        <span>{t.sizes}</span>
      </div>
      {t.help}
    </div>
  );
}
