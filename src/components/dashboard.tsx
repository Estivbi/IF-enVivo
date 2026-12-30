"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnswerPanel, type AnswerState } from "./answer-panel";
import { EmbedCodeButton } from "./embed-code-button";
import { FireList, fireName, fireSummary, officialSearchUrl, type Row } from "./fire-list";
import { FlameKey } from "./flame-key";
import { PlaceSearch, type PlaceResult } from "./place-search";
import { Tour } from "./tour";
import { WorldMap, type Focus, type MapPlace } from "./world-map";
import { answerFor, NEARBY_KM, nearParam, viewParam, WORLD_VIEW, type Bounds, type LngLat } from "@/lib/fire-view";
import { distanceKm } from "@/lib/geo";
import { countryName, MESSAGES, type Locale } from "@/lib/i18n";
import type { FireEventCollection, FireEventFeature, HotspotPointCollection } from "@/lib/types";

const POLL_INTERVAL_MS = 5 * 60 * 1000;
const NO_FIRES: FireEventFeature[] = [];

type FiresResponse = FireEventCollection & { meta?: { total?: number; truncated?: boolean; countryCode?: string | null } };
type ChosenPlace = MapPlace & { countryCode: string | null };

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return (await res.json()) as T;
}

export function Dashboard({
  locale,
  country,
  bounds,
  tourSeen,
}: {
  locale: Locale;
  country: string | null;
  bounds: Bounds | null;
  tourSeen: boolean;
}) {
  const t = MESSAGES[locale];
  const [intro, setIntro] = useState(!tourSeen);
  const [tour, setTour] = useState(false);
  const [listOpen, setListOpen] = useState(false);

  const [area, setArea] = useState<"country" | "world" | "map">(bounds ? "country" : "world");
  const [view, setView] = useState(bounds && tourSeen ? viewParam(bounds) : WORLD_VIEW);
  const [focus, setFocus] = useState<Focus>(bounds ? { kind: "bounds", bounds } : { kind: "world" });
  const [fires, setFires] = useState<FiresResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const [selected, setSelected] = useState<FireEventFeature | null>(null);
  const [points, setPoints] = useState<HotspotPointCollection | null>(null);

  const [place, setPlace] = useState<ChosenPlace | null>(null);
  const [nearby, setNearby] = useState<FireEventFeature[] | null>(null);
  const [nearbyCountry, setNearbyCountry] = useState<string | null>(null);
  const [nearbyFailed, setNearbyFailed] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);
  const listButtonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLElement>(null);

  const endIntro = useCallback(() => {
    setIntro(false);
    setTour(true);
  }, []);

  function startIntro() {
    setListOpen(false);
    clearPlace();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setTour(true);
    else setIntro(true);
  }

  // El servidor no sabe si la persona ha pedido menos movimiento.
  useLayoutEffect(() => {
    if (!tourSeen && window.matchMedia("(prefers-reduced-motion: reduce)").matches) endIntro();
  }, [tourSeen, endIntro]);

  const closeTour = useCallback(() => {
    setTour(false);
    document.cookie = `focos-tour=1; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    searchRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const load = () =>
      getJson<FiresResponse>(`/api/fires?bbox=${view}`, controller.signal).then(
        (data) => {
          setFires(data);
          setFailed(false);
        },
        () => !controller.signal.aborted && setFailed(true),
      );
    load();
    const interval = setInterval(load, POLL_INTERVAL_MS);
    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, [view, attempt]);

  const selectedId = selected?.properties.id ?? null;
  useEffect(() => {
    setPoints(null);
    if (!selectedId) return;
    const controller = new AbortController();
    getJson<HotspotPointCollection>(`/api/fires/${selectedId}/points`, controller.signal).then(setPoints, () => {
      // Sin detecciones sueltas, el incendio sigue en el mapa.
    });
    return () => controller.abort();
  }, [selectedId]);

  useEffect(() => {
    if (!place) return;
    const controller = new AbortController();
    getJson<FiresResponse>(`/api/fires?near=${nearParam(place.coords)}`, controller.signal).then(
      ({ features, meta }) => {
        setNearby(features);
        setNearbyCountry(meta?.countryCode ?? null);
        const km = answerFor(place.coords, features)?.nearest.km ?? 0;
        const radiusKm = km <= NEARBY_KM ? NEARBY_KM * 1.1 : Math.min(3000, km * 1.15);
        setFocus({ kind: "place", center: place.coords, radiusKm });
      },
      () => !controller.signal.aborted && setNearbyFailed(true),
    );
    return () => controller.abort();
  }, [place]);

  function clearPlace() {
    setPlace(null);
    setNearby(null);
    setNearbyCountry(null);
    setNearbyFailed(false);
  }

  function choosePlace(next: ChosenPlace) {
    setLocationError(null);
    setSelected(null);
    setNearby(null);
    setNearbyCountry(null);
    setNearbyFailed(false);
    setPlace(next);
    setArea("map");
    setFocus({ kind: "place", center: next.coords, radiusKm: NEARBY_KM * 1.1 });
  }

  function locate() {
    if (!navigator.geolocation) return setLocationError(t.search.noGeolocation);
    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const here: LngLat = [coords.longitude, coords.latitude];
        choosePlace({ name: "", coords: here, countryCode: null });
      },
      (error) => {
        setLocating(false);
        setLocationError(error.code === error.PERMISSION_DENIED ? t.search.denied : t.search.noPosition);
      },
      { enableHighAccuracy: false, timeout: 10_000 },
    );
  }

  function seeWorld() {
    clearPlace();
    setSelected(null);
    setArea("world");
    setFocus({ kind: "world" });
  }

  const onView = useCallback((next: string, moved: boolean) => {
    setView(next);
    if (moved) setArea(next === WORLD_VIEW ? "world" : "map");
  }, []);

  const all = useMemo(() => {
    const byId = new Map<string, FireEventFeature>();
    for (const f of [...(fires?.features ?? NO_FIRES), ...(nearby ?? NO_FIRES), ...(selected ? [selected] : [])]) {
      byId.set(f.properties.id, f);
    }
    return byId;
  }, [fires, nearby, selected]);
  const features = useMemo(() => [...all.values()], [all]);

  const rows = useMemo<Row[]>(() => {
    if (place && nearby) {
      return nearby
        .map((feature) => ({ feature, km: distanceKm(place.coords, feature.geometry.coordinates) }))
        .sort((a, b) => a.km - b.km);
    }
    return (fires?.features ?? NO_FIRES)
      .map((feature) => ({ feature, km: null }))
      .sort((a, b) => b.feature.properties.lastDetectedAt.localeCompare(a.feature.properties.lastDetectedAt));
  }, [fires, nearby, place]);

  function select(id: string) {
    const fire = all.get(id);
    if (!fire) return;
    setSelected(fire);
    if (listOpen) closeList();
    setFocus({ kind: "fire", center: fire.geometry.coordinates });
  }

  // Con textContent: los nombres vienen de fuera y no se interpretan como HTML.
  function popupFor(id: string): HTMLElement | null {
    const fire = all.get(id)?.properties;
    if (!fire) return null;
    const { where, size } = fireSummary(fire, t, locale);
    const root = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = fireName(fire, t);
    const lines = [where, size].map((text) => {
      const line = document.createElement("div");
      line.textContent = text;
      return line;
    });
    const link = document.createElement("a");
    link.href = officialSearchUrl(fire, t, locale);
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = t.fire.official;
    root.append(title, ...lines, link);
    return root;
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (intro) endIntro();
      else if (tour) closeTour();
      else if (listOpen) closeList();
      else if (place) {
        clearPlace();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [intro, tour, listOpen, place, endIntro, closeTour]);

  useEffect(() => {
    if (listOpen) listRef.current?.focus();
  }, [listOpen]);

  function closeList() {
    setListOpen(false);
    listButtonRef.current?.focus();
  }

  const answer: AnswerState = nearbyFailed
    ? { status: "failed" }
    : place && nearby
      ? { status: "done", answer: answerFor(place.coords, nearby) }
      : { status: "loading" };
  const shown = area === "country" ? countryName(country, locale) : area === "world" ? t.view.world : t.view.area;
  const total = fires?.meta?.total ?? fires?.features.length ?? 0;
  const truncated = Boolean(fires?.meta?.truncated);

  return (
    <div className="fixed inset-0 overflow-hidden bg-white text-ink">
      {!intro && (
        <>
          <aside
            ref={listRef}
            id="fire-list"
            tabIndex={-1}
            aria-label={t.list.open}
            className={`fixed inset-y-0 left-0 z-30 w-full flex-col overflow-y-auto border-r border-line bg-white outline-none lg:flex lg:w-80 ${listOpen ? "flex" : "hidden"}`}
          >
            <div className="flex items-center gap-2 px-4 pt-4 pb-3">
              <Image src="/focosif-svg.svg" alt="" width={30} height={30} />
              <h1 className="text-lg font-semibold">FOCOS</h1>
              <nav aria-label={t.language} className="ml-auto flex text-sm">
                {(["es", "en"] as const).map((code) => (
                  // Recarga completa: el servidor cambia `<html lang>` y guarda la elección.
                  <a
                    key={code}
                    href={`/?lang=${code}`}
                    lang={code}
                    aria-label={code === "es" ? "Español" : "English"}
                    aria-current={code === locale ? "true" : undefined}
                    className={`grid size-11 place-items-center ${code === locale ? "font-semibold" : "link"}`}
                  >
                    {code.toUpperCase()}
                  </a>
                ))}
              </nav>
              <button type="button" onClick={closeList} className="link min-h-11 text-sm lg:hidden">
                {t.list.close}
              </button>
            </div>
            <p className="px-4 pb-4 text-[13px]/5 text-ink-mid">
              {t.lead} <strong className="font-medium text-fire">{t.notOfficial}</strong>
            </p>
            <h2 className="px-4 pb-2.5 text-[13px] font-medium text-ink-soft">
              {place && nearby ? t.list.byDistance(place.name || t.answer.here) : t.list.title}
            </h2>
            <div className="flex-1 lg:min-h-40 lg:overflow-y-auto">
              {!fires && !failed && <p className="px-4 py-3 text-sm text-ink-soft">{t.list.loading}</p>}
              {fires && rows.length === 0 && <p className="px-4 py-3 text-sm">{t.list.empty}</p>}
              {rows.length > 0 && <FireList t={t} locale={locale} rows={rows} selectedId={selectedId} onSelect={select} />}
            </div>
            <FlameKey t={t.key} />
            <div className="border-t border-line px-4 py-1.5">
              <button type="button" onClick={startIntro} className="link min-h-11 text-[13px]">
                {t.tour.label}
              </button>
              <EmbedCodeButton t={t.embed} label={t.embed.map} />
              <nav className="flex gap-4 text-[13px]">
                <Link href="/sobre" className="link inline-flex min-h-11 items-center">{t.nav.about}</Link>
                <Link href="/aviso-legal" className="link inline-flex min-h-11 items-center">{t.nav.legal}</Link>
                <a href="https://github.com/Estivbi/IF-enVivo" target="_blank" rel="noopener noreferrer" className="link inline-flex min-h-11 items-center">
                  {t.nav.code}
                </a>
              </nav>
            </div>
          </aside>

          <header className="absolute inset-x-0 bottom-0 z-20 h-[132px] border-t border-line bg-white lg:bottom-auto lg:left-80 lg:top-0 lg:h-[68px] lg:border-b lg:border-t-0">
            <PlaceSearch
              t={t}
              locale={locale}
              inputRef={searchRef}
              onPlace={({ name, coords, countryCode }: PlaceResult) => choosePlace({ name, coords, countryCode })}
              onLocate={locate}
              locating={locating}
              message={locationError}
            >
              <button ref={listButtonRef} type="button" onClick={() => setListOpen(true)} aria-expanded={listOpen} aria-controls="fire-list" className="btn lg:hidden">
                {t.list.open}
              </button>
            </PlaceSearch>
          </header>

          <div className="absolute inset-x-0 top-0 z-10 flex h-12 items-center justify-between gap-3 border-b border-line bg-white px-3 text-sm text-ink-mid lg:left-80 lg:top-[68px] lg:px-4">
            <p className="truncate" aria-live="polite">
              {t.view.showing} <strong className="font-semibold text-ink">{shown}</strong>
              {area === "country" && <span className="max-sm:hidden">{t.view.connecting}</span>}
            </p>
            {area !== "world" && (
              <button type="button" onClick={seeWorld} className="link min-h-11 shrink-0">
                {t.view.seeWorld}
              </button>
            )}
          </div>
        </>
      )}

      <main
        id="main-content"
        className={`absolute bg-space ${
          intro
            ? "inset-0"
            : `inset-x-0 top-12 lg:bottom-0 lg:left-80 lg:top-[116px] ${place ? "bottom-[calc(132px+40%)] lg:right-95" : "bottom-[132px]"}`
        }`}
      >
        <WorldMap
          t={t}
          fires={features}
          selectedId={selectedId}
          points={points}
          place={place}
          focus={focus}
          intro={intro}
          onIntroEnd={endIntro}
          onSelect={select}
          onView={onView}
          popupFor={popupFor}
        />
        {intro && (
          <div
            className="absolute inset-0 z-10 flex flex-col items-start justify-end p-6 text-white motion-reduce:hidden lg:p-16"
            onPointerDown={endIntro}
          >
            <h1 className="max-w-[9ch] text-[clamp(38px,6vw,76px)] leading-none font-semibold tracking-tighter">{t.intro}</h1>
            <button type="button" onClick={endIntro} className="btn mt-5">
              {t.skipIntro}
            </button>
          </div>
        )}
        {!intro && failed && (
          <div role="alert" className="absolute left-3 top-3 z-10 flex max-w-[calc(100%-12rem)] flex-wrap items-center gap-3 rounded border border-field bg-white px-3.5 py-2 text-sm">
            <span>{t.list.failed}</span>
            <button type="button" onClick={() => setAttempt(attempt + 1)} className="btn">{t.list.retry}</button>
          </div>
        )}
        {!intro && fires && rows.length === 0 && !tour && (
          <p className="absolute bottom-16 left-3 z-10 rounded bg-white px-2.5 py-1.5 text-[13px] text-ink-mid lg:hidden">{t.list.empty}</p>
        )}
        {!intro && truncated && !tour && (
          <p className="absolute bottom-16 left-3 z-10 max-w-[calc(100%-5rem)] lg:bottom-3 rounded bg-white px-2.5 py-1.5 text-[13px] text-ink-mid">
            {t.view.strongest((fires?.features.length ?? 0).toLocaleString(locale), total.toLocaleString(locale))}
          </p>
        )}
        {!intro && tour && <Tour t={t.tour} onClose={closeTour} />}
      </main>

      {!intro && place && (
        <AnswerPanel
          t={t.answer}
          locale={locale}
          place={place.name || t.answer.here}
          countryCode={place.countryCode ?? nearbyCountry}
          state={answer}
          nameOf={(fire) => fireName(fire.properties, t)}
          onClose={() => {
            clearPlace();
            searchRef.current?.focus();
          }}
        />
      )}
    </div>
  );
}
