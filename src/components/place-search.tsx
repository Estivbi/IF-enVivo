"use client";

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import type { LngLat } from "@/lib/fire-view";
import { countryName, type Locale, type Messages } from "@/lib/i18n";

export type PlaceResult = { id: string; name: string; region: string; countryCode: string; coords: LngLat };

const DEBOUNCE_MS = 200;

export function PlaceSearch({
  t,
  locale,
  inputRef,
  onPlace,
  onLocate,
  locating,
  message,
  children,
}: {
  t: Messages;
  locale: Locale;
  inputRef: RefObject<HTMLInputElement | null>;
  onPlace: (place: PlaceResult) => void;
  onLocate: () => void;
  locating: boolean;
  message: string | null;
  children?: ReactNode;
}) {
  const listId = useId();
  const [text, setText] = useState("");
  const [places, setPlaces] = useState<PlaceResult[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const formRef = useRef<HTMLFormElement>(null);
  const query = text.trim();

  useEffect(() => {
    setActive(-1);
    setPlaces(null);
    setFailed(false);
    if (query.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/places?q=${encodeURIComponent(query)}`, { signal: controller.signal });
        if (!res.ok) throw new Error(String(res.status));
        setPlaces(((await res.json()) as { places: PlaceResult[] }).places);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  function choose(place: PlaceResult) {
    setOpen(false);
    setText("");
    onPlace(place);
  }

  function submit() {
    setOpen(true);
    if (!places?.length) return;
    // Con varios lugares del mismo nombre no se elige uno sin preguntar.
    if (active >= 0 || places.length === 1) choose(places[Math.max(0, active)]);
    else setActive(0);
  }

  const shown = open && query.length >= 2;
  const notice = failed ? t.search.failed : places?.length === 0 ? t.search.none : null;

  return (
    <form
      ref={formRef}
      role="search"
      className="relative grid h-full grid-cols-[1fr_auto] content-center gap-2 px-3 lg:flex lg:items-center lg:gap-3 lg:px-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      onBlur={(e) => {
        if (!formRef.current?.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <label htmlFor={`${listId}-input`} className="sr-only shrink-0 text-sm text-ink-mid lg:not-sr-only">
        {t.search.label}
      </label>
      <input
        id={`${listId}-input`}
        ref={inputRef}
        type="text"
        role="combobox"
        autoComplete="off"
        maxLength={80}
        aria-autocomplete="list"
        aria-expanded={shown && Boolean(places?.length)}
        aria-controls={listId}
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        placeholder={t.search.placeholder}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          const count = places?.length ?? 0;
          if (e.key === "ArrowDown" && count) {
            e.preventDefault();
            setActive((active + 1) % count);
          } else if (e.key === "ArrowUp" && count) {
            e.preventDefault();
            setActive((active <= 0 ? count : active) - 1);
          } else if (e.key === "Escape" && shown) {
            e.stopPropagation();
            setOpen(false);
          }
        }}
        className="h-11 min-w-0 flex-1 rounded border border-field bg-white px-3 text-base text-ink placeholder:text-ink-soft"
      />
      <button type="submit" className="btn btn-main">{t.search.submit}</button>
      <button type="button" onClick={onLocate} disabled={locating} className="btn flex-1 lg:flex-none">
        {locating ? t.search.locating : t.search.locate}
      </button>
      {children}

      <ul
        id={listId}
        role="listbox"
        aria-label={t.search.results}
        hidden={!shown || !places?.length}
        className="absolute inset-x-0 bottom-full z-20 max-h-[50vh] overflow-y-auto border border-field bg-white lg:inset-x-4 lg:bottom-auto lg:top-[60px]"
      >
        {places?.map((place, i) => (
          <li
            key={place.id}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => choose(place)}
            className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 border-b border-line px-3.5 py-1.5 last:border-b-0 hover:bg-hover ${i === active ? "bg-hover" : ""}`}
          >
            <span>{place.name}</span>{" "}
            <span className="text-right text-sm text-ink-soft">
              {[place.region, countryName(place.countryCode, locale)].filter(Boolean).join(", ")}
            </span>
          </li>
        ))}
      </ul>
      {((shown && notice) || message) && (
        <p role="alert" className="absolute inset-x-0 bottom-full z-20 border border-field bg-white px-3.5 py-3 text-sm lg:inset-x-4 lg:bottom-auto lg:top-[60px]">
          {shown && notice ? notice : message}
        </p>
      )}
    </form>
  );
}
