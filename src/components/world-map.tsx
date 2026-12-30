"use client";

import { useEffect, useRef, useState } from "react";
import {
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  Popup,
  type ExpressionSpecification,
  type GeoJSONSource,
  type StyleSpecification,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { boundsAround, circle, flameScale, RINGS_KM, viewParam, WORLD_VIEW, type Bounds, type LngLat } from "@/lib/fire-view";
import { addFlames, FLAME_FRAME_MS, FLAME_VARIANTS } from "@/lib/flame";
import type { Messages } from "@/lib/i18n";
import { FRP_COLOR, OVERLAYS, SATELLITE_STYLE, STREETS_STYLE, type OverlayId } from "@/lib/map-layers";
import type { FireEventFeature, HotspotPointCollection } from "@/lib/types";

export type Focus =
  | { kind: "world" }
  | { kind: "bounds"; bounds: Bounds }
  | { kind: "fire"; center: LngLat }
  | { kind: "place"; center: LngLat; radiusKm: number };

export type MapPlace = { name: string; coords: LngLat };

const EMPTY: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };
const FIRE_ZOOM = 10;
const INTRO_TURN_MS = 3200;
const FLIGHT_MS = 2800;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Zoom con el que el globo entero cabe en el contenedor. */
function globeZoom(map: MapLibreMap, latitude = 15): number {
  const { width, height } = map.getContainer().getBoundingClientRect();
  const { left = 0, right = 0, top = 0, bottom = 0 } = map.getPadding();
  const radius = 0.44 * Math.min(width - left - right, height - top - bottom);
  return Math.log2((2 * Math.PI * Math.max(60, radius) * Math.cos((latitude * Math.PI) / 180)) / 512);
}

function flames(fires: FireEventFeature[]): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: fires.map((f) => ({
      type: "Feature",
      geometry: f.geometry,
      properties: {
        id: f.properties.id,
        status: f.properties.status,
        size: flameScale(f.properties.pointCount),
        variant: parseInt(f.properties.id.slice(0, 6), 16) % FLAME_VARIANTS || 0,
      },
    })),
  };
}

function rings(place: MapPlace | null): GeoJSON.FeatureCollection {
  if (!place) return EMPTY;
  return {
    type: "FeatureCollection",
    features: RINGS_KM.map((km) => ({
      type: "Feature",
      geometry: { type: "LineString", coordinates: circle(place.coords, km) },
      properties: {},
    })),
  };
}

// De cerca, la llama elegida deja paso a sus detecciones.
const flameOpacity = (selectedId: string | null): ExpressionSpecification => [
  "interpolate",
  ["linear"],
  ["zoom"],
  7.5, 1,
  9, ["case", ["==", ["get", "id"], selectedId ?? ""], 0, 1],
];

export function WorldMap({
  t,
  fires,
  selectedId,
  points,
  place,
  focus,
  intro,
  onIntroEnd,
  onSelect,
  onView,
  popupFor,
}: {
  t: Messages;
  fires: FireEventFeature[];
  selectedId: string | null;
  points: HotspotPointCollection | null;
  place: MapPlace | null;
  focus: Focus;
  intro: boolean;
  onIntroEnd: () => void;
  onSelect: (id: string) => void;
  onView: (view: string, moved: boolean) => void;
  popupFor: (id: string) => HTMLElement | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [basemap, setBasemap] = useState<"satellite" | "streets">("satellite");
  const [overlays, setOverlays] = useState<ReadonlySet<OverlayId>>(new Set());
  // Solo se vuela tras la entrada o por algo que haga la persona.
  const flies = useRef(intro);
  const [streetsFailed, setStreetsFailed] = useState(false);
  const styleRequest = useRef(0);
  const [failed, setFailed] = useState(false);

  // `style.load` llega tarde y se repite al cambiar de mapa: lee siempre lo último.
  const latest = useRef({ t, fires, selectedId, points, place, focus, intro, overlays, onIntroEnd, onSelect, onView, popupFor });
  useEffect(() => {
    latest.current = { t, fires, selectedId, points, place, focus, intro, overlays, onIntroEnd, onSelect, onView, popupFor };
  });

  useEffect(() => {
    if (!containerRef.current) return;
    const still = reducedMotion();
    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: containerRef.current,
        style: SATELLITE_STYLE,
        center: [-60, 15],
        zoom: 1,
        locale: {
          "Map.Title": latest.current.t.map.label,
          "NavigationControl.ZoomIn": latest.current.t.map.zoomIn,
          "NavigationControl.ZoomOut": latest.current.t.map.zoomOut,
          "AttributionControl.ToggleAttribution": latest.current.t.map.credits,
          "Popup.Close": latest.current.t.map.closePopup,
        },
        attributionControl: { compact: true, customAttribution: "NASA FIRMS, GeoNames, OpenStreetMap" },
      });
    } catch {
      // Sin WebGL no hay mapa, pero la lista y el buscador siguen funcionando.
      setFailed(true);
      if (latest.current.intro) latest.current.onIntroEnd();
      return;
    }
    mapRef.current = map;
    map.addControl(new NavigationControl({ showCompass: false }), "bottom-right");
    if (latest.current.intro) map.setPadding(introPadding());
    map.jumpTo({ center: [-60, 15], zoom: globeZoom(map) });

    map.on("style.load", () => {
      map.setProjection({ type: "globe" });
      map.setSky({ "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 0.7, 5, 0.3, 7, 0] });
      const { fires, points, place, selectedId, overlays } = latest.current;
      for (const { id, tiles, attribution, maxzoom } of OVERLAYS) {
        map.addSource(id, { type: "raster", tiles: [tiles()], tileSize: 256, attribution, ...(maxzoom && { maxzoom }) });
        map.addLayer({
          id,
          type: "raster",
          source: id,
          layout: { visibility: overlays.has(id) ? "visible" : "none" },
          paint: { "raster-opacity": 0.85 },
        });
      }
      map.addSource("rings", { type: "geojson", data: rings(place) });
      map.addLayer({ id: "rings-edge", type: "line", source: "rings", paint: { "line-color": "#14211d", "line-width": 3.5, "line-opacity": 0.45 } });
      map.addLayer({ id: "rings", type: "line", source: "rings", paint: { "line-color": "#ffffff", "line-width": 1.6 } });
      map.addSource("points", { type: "geojson", data: (points ?? EMPTY) as GeoJSON.FeatureCollection });
      const isPoint: ExpressionSpecification = ["==", ["get", "kind"], "hotspot"];
      map.addLayer({ id: "points-glow", type: "circle", source: "points", filter: isPoint, paint: { "circle-radius": 11, "circle-blur": 1, "circle-color": FRP_COLOR, "circle-opacity": 0.6 } });
      map.addLayer({ id: "points", type: "circle", source: "points", filter: isPoint, paint: { "circle-radius": 3.5, "circle-color": FRP_COLOR } });

      addFlames(map, !still);
      map.addSource("fires", { type: "geojson", data: flames(fires) });
      map.addLayer({
        id: "fires-inactive",
        type: "circle",
        source: "fires",
        filter: ["!=", ["get", "status"], "active"],
        paint: { "circle-radius": 5, "circle-color": "#7d8a85", "circle-stroke-width": 2, "circle-stroke-color": "#ffffff" },
      });
      map.addLayer({
        id: "fires",
        type: "symbol",
        source: "fires",
        filter: ["==", ["get", "status"], "active"],
        layout: {
          "icon-image": ["concat", "flame-", ["get", "variant"]],
          "icon-anchor": "bottom",
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
          "symbol-sort-key": ["get", "size"],
          "icon-size": ["interpolate", ["linear"], ["zoom"], 1, ["*", 0.22, ["get", "size"]], 5, ["*", 0.75, ["get", "size"]], 9, ["get", "size"]],
        },
        paint: { "icon-opacity": flameOpacity(selectedId) },
      });
    });

    let pinned = false;
    // Sin `focusAfterOpen`, pasar el ratón por el mapa no quita el foco del buscador.
    const popup = new Popup({ closeButton: true, closeOnClick: false, focusAfterOpen: false, offset: 14, className: "fire-popup", maxWidth: "280px" });
    const show = (id: string | undefined, at: LngLat) => {
      const content = id && latest.current.popupFor(id);
      if (content) popup.setLngLat(at).setDOMContent(content).addTo(map);
    };
    for (const layer of ["fires", "fires-inactive"]) {
      map.on("mouseenter", layer, (e) => {
        map.getCanvas().style.cursor = "pointer";
        const feature = e.features?.[0];
        pinned = false;
        if (feature) show(feature.properties.id, (feature.geometry as GeoJSON.Point).coordinates as LngLat);
      });
      map.on("mouseleave", layer, () => {
        map.getCanvas().style.cursor = "";
        // Con un clic, la ficha se queda para poder usar su enlace.
        if (!pinned) popup.remove();
      });
      map.on("click", layer, (e) => {
        const feature = e.features?.[0];
        if (!feature) return;
        show(feature.properties.id, (feature.geometry as GeoJSON.Point).coordinates as LngLat);
        pinned = true;
        latest.current.onSelect(feature.properties.id);
      });
    }

    map.on("click", (e) => {
      if (map.queryRenderedFeatures(e.point, { layers: ["fires", "fires-inactive"].filter((id) => map.getLayer(id)) }).length) return;
      pinned = false;
      popup.remove();
    });

    let timer: ReturnType<typeof setTimeout> | undefined;
    let moved = false;
    const report = (e: { originalEvent?: unknown }) => {
      clearTimeout(timer);
      // Al elegir un incendio, la lista se queda como estaba hasta que la persona mueve el mapa.
      if (e.originalEvent) moved = true;
      else if (latest.current.focus.kind === "fire" && !moved) return;
      timer = setTimeout(() => {
        if (latest.current.intro || map.isMoving()) return;
        const bounds = map.getBounds();
        const whole = map.getZoom() < globeZoom(map) + 0.7;
        latest.current.onView(
          whole
            ? WORLD_VIEW
            : viewParam({ west: bounds.getWest(), south: bounds.getSouth(), east: bounds.getEast(), north: bounds.getNorth() }),
          moved,
        );
        moved = false;
      }, 350);
    };
    map.on("moveend", report);

    // Las llamas solo se repintan si el sistema admite movimiento y la pestaña se ve.
    const repaint = still ? undefined : setInterval(() => !document.hidden && map.triggerRepaint(), FLAME_FRAME_MS);

    return () => {
      clearTimeout(timer);
      clearInterval(repaint);
      popup.remove();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Entrada: el globo gira y después, ya con los paneles, baja al país.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !intro) return;
    flies.current = true;
    map.setPadding(introPadding());
    map.easeTo({ center: [-15, 15], zoom: globeZoom(map), duration: INTRO_TURN_MS, easing: (x) => x });
    const timer = setTimeout(() => latest.current.onIntroEnd(), INTRO_TURN_MS);
    return () => clearTimeout(timer);
  }, [intro]);

  useEffect(() => {
    const map = mapRef.current;
    if (intro) return;
    if (!map) {
      // Sin mapa, la lista sigue a lo que se pide ver.
      if (focus.kind === "world") latest.current.onView(WORLD_VIEW, false);
      else if (focus.kind !== "fire") {
        const area = focus.kind === "bounds" ? focus.bounds : boundsAround(focus.center, focus.radiusKm);
        latest.current.onView(viewParam(area), false);
      }
      return;
    }
    map.setPadding({ left: 0, top: 0, right: 0, bottom: 0 });
    map.resize();
    const duration = reducedMotion() || !flies.current ? 0 : FLIGHT_MS;
    flies.current = true;
    if (focus.kind === "world") {
      map.flyTo({ center: [map.getCenter().lng, 15], zoom: globeZoom(map), duration });
    } else if (focus.kind === "fire") {
      map.flyTo({ center: focus.center, zoom: FIRE_ZOOM, duration });
    } else {
      const { west, south, east, north } = focus.kind === "bounds" ? focus.bounds : boundsAround(focus.center, focus.radiusKm);
      map.fitBounds([west, south, east, north], { padding: 24, duration });
    }
  }, [focus, intro]);

  useEffect(() => {
    (mapRef.current?.getSource("fires") as GeoJSONSource | undefined)?.setData(flames(fires));
  }, [fires]);

  useEffect(() => {
    (mapRef.current?.getSource("points") as GeoJSONSource | undefined)?.setData((points ?? EMPTY) as GeoJSON.FeatureCollection);
  }, [points]);

  useEffect(() => {
    const map = mapRef.current;
    if (map?.getLayer("fires")) map.setPaintProperty("fires", "icon-opacity", flameOpacity(selectedId));
  }, [selectedId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    (map.getSource("rings") as GeoJSONSource | undefined)?.setData(rings(place));
    if (!place) return;
    const label = (text: string, at: LngLat, className: string, offset: [number, number] = [0, 0]) => {
      const element = document.createElement("span");
      element.className = className;
      element.textContent = text;
      return new Marker({ element, offset }).setLngLat(at).addTo(map);
    };
    const markers = [
      label("", place.coords, "place-cross"),
      ...(place.name ? [label(place.name, place.coords, "map-label map-label-place", [0, -20])] : []),
      ...RINGS_KM.map((km) => label(`${km} km`, circle(place.coords, km)[32], "map-label")),
    ];
    return () => markers.forEach((marker) => marker.remove());
  }, [place]);

  async function changeBasemap(next: "satellite" | "streets") {
    const request = ++styleRequest.current;
    setStreetsFailed(false);
    if (next === basemap) return;
    let style = SATELLITE_STYLE;
    if (next === "streets") {
      // Con un estilo que no carga, MapLibre borraría también los incendios.
      try {
        const res = await fetch(STREETS_STYLE);
        if (!res.ok) throw new Error(String(res.status));
        style = (await res.json()) as StyleSpecification;
      } catch {
        if (request === styleRequest.current) setStreetsFailed(true);
        return;
      }
      // Mientras llegaba se ha pedido otro mapa.
      if (request !== styleRequest.current || !mapRef.current) return;
    }
    setBasemap(next);
    mapRef.current?.setStyle(style, { diff: false });
  }

  function toggleOverlay(id: OverlayId) {
    const next = new Set(overlays);
    if (!next.delete(id)) next.add(id);
    setOverlays(next);
    const map = mapRef.current;
    if (map?.getLayer(id)) map.setLayoutProperty(id, "visibility", next.has(id) ? "visible" : "none");
  }

  const overlayText = {
    nasa: [t.map.nasa, t.map.nasaHelp],
    msg: [t.map.msg, t.map.msgHelp],
    mtg: [t.map.mtg, t.map.mtgHelp],
  };

  return (
    <div className="h-full w-full" role="region" aria-label={t.map.label}>
      <div ref={containerRef} className="h-full w-full" />
      {failed && <p className="absolute inset-x-4 top-24 text-center text-sm">{t.map.unavailable}</p>}
      {!intro && (
        <div className="absolute right-3 top-3 z-10 flex flex-col items-end gap-2">
          <div role="group" aria-label={t.map.type} className="flex">
            {(["satellite", "streets"] as const).map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={basemap === id}
                onClick={() => changeBasemap(id)}
                className={`min-h-11 border border-action px-3.5 text-sm font-medium first:rounded-l last:rounded-r ${
                  basemap === id ? "bg-action text-white" : "bg-white text-ink hover:bg-hover"
                }`}
              >
                {t.map[id]}
              </button>
            ))}
          </div>
          {streetsFailed && <p role="status" className="max-w-64 rounded border border-field bg-white px-3 py-2 text-sm">{t.map.streetsFailed}</p>}
          <details className="max-w-64 rounded border border-field bg-white text-sm">
            <summary className="flex min-h-11 cursor-pointer items-center justify-end px-3.5 font-medium">{t.map.layers}</summary>
            <div className="border-t border-line p-3">
              {OVERLAYS.map(({ id }) => (
                <label key={id} className="flex min-h-11 cursor-pointer items-start gap-2 py-1.5">
                  <input type="checkbox" checked={overlays.has(id)} onChange={() => toggleOverlay(id)} className="mt-0.5 size-5 shrink-0 accent-action" />
                  <span>
                    {overlayText[id][0]}
                    <span className="block text-xs text-ink-soft">{overlayText[id][1]}</span>
                  </span>
                </label>
              ))}
            </div>
          </details>
        </div>
      )}
    </div>
  );
}

// Coloca el globo donde quedará el hueco del mapa cuando entren los paneles.
function introPadding() {
  return window.innerWidth >= 1024
    ? { left: 320, top: 116, right: 0, bottom: 0 }
    : { left: 0, top: 48, right: 0, bottom: 132 };
}
