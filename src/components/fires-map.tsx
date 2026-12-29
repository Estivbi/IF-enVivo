"use client";

import { useEffect, useRef } from "react";
import {
  Map as MapLibreMap,
  NavigationControl,
  Popup,
  type GeoJSONSource,
  type MapGeoJSONFeature,
} from "maplibre-gl";
import type { DataDrivenPropertyValueSpecification } from "@maplibre/maplibre-gl-style-spec";
import "maplibre-gl/dist/maplibre-gl.css";
import { FRP_COLOR, SATELLITE_STYLE } from "@/lib/map-layers";
import type { FireEventCollection, HotspotPointCollection } from "@/lib/types";

const SPAIN_CENTER: [number, number] = [-3.7, 40.2];

const STATUS_COLOR: Record<string, string> = {
  active: "#f97316", // orange
  inactive: "#9ca3af", // gray
};

const EMPTY_POINTS: HotspotPointCollection = { type: "FeatureCollection", features: [] };

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Mapa mínimo de /embed, el widget para otras webs. */
export function FiresMap({
  fires,
  selectedId,
  onSelect,
}: {
  fires: FireEventCollection;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  // 'style.load' fires asynchronously, maybe after /api/fires answered: read the latest data.
  const firesRef = useRef(fires);
  firesRef.current = fires;
  const hotspotPointsRef = useRef<HotspotPointCollection>(EMPTY_POINTS);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new MapLibreMap({
      container: containerRef.current,
      style: SATELLITE_STYLE,
      center: SPAIN_CENTER,
      zoom: 5.5,
    });
    mapRef.current = map;
    map.addControl(new NavigationControl(), "top-right");

    map.on("style.load", () => {
      // Raw hotspot "cloud" for the selected fire, from /api/fires/:id/points.
      // Originally tried NASA GIBS's own hotspot overlay for this but it
      // 404s on literally every tile/date I throw at it (checked with curl,
      // not just in the browser) — probably down on their end. Using our
      // own already-ingested points instead works just as well anyway.
      map.addSource("hotspot-points", {
        type: "geojson",
        data: hotspotPointsRef.current as unknown as GeoJSON.FeatureCollection,
      });
      // NASA FIRMS/Worldview-style hotspots: a soft blurred halo (circle-blur)
      // under a bright core, colour scaling yellow → orange → red by
      // radiative power (FRP) the same way the official FIRMS map does —
      // low-energy detections read as embers, high-FRP ones as hot fire.
      map.addLayer({
        id: "hotspot-points-glow",
        type: "circle",
        source: "hotspot-points",
        filter: ["==", ["get", "kind"], "hotspot"],
        paint: {
          "circle-radius": 9,
          "circle-blur": 1,
          "circle-color": FRP_COLOR,
          "circle-opacity": 0.55,
        },
      });
      map.addLayer({
        id: "hotspot-points-circles",
        type: "circle",
        source: "hotspot-points",
        filter: ["==", ["get", "kind"], "hotspot"],
        paint: {
          "circle-radius": 3,
          "circle-color": FRP_COLOR,
          "circle-opacity": 0.9,
        },
      });

      map.addSource("fire-events", {
        type: "geojson",
        data: firesRef.current as unknown as GeoJSON.FeatureCollection,
      });
      const FIRE_EVENT_COLOR: DataDrivenPropertyValueSpecification<string> = [
        "match",
        ["get", "status"],
        "active", STATUS_COLOR.active,
        "inactive", STATUS_COLOR.inactive,
        STATUS_COLOR.active,
      ];
      // Fades out between zoom 7 and 10 — flying into a selected fire (zoom
      // 10, see the selectedId effect below) should reveal the individual
      // glowing hotspots underneath instead of staying hidden behind one
      // big aggregated blob.
      const FIRE_EVENT_ZOOM_OPACITY: DataDrivenPropertyValueSpecification<number> = [
        "interpolate",
        ["linear"],
        ["zoom"],
        7, 1,
        10, 0,
      ];
      // Same glow-halo treatment as the raw hotspots, scaled up — makes the
      // aggregated fire markers read as "this place is burning" at a glance,
      // even zoomed out to see the whole country.
      map.addLayer({
        id: "fire-events-glow",
        type: "circle",
        source: "fire-events",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["get", "pointCount"], 3, 14, 30, 34],
          "circle-blur": 1,
          "circle-color": FIRE_EVENT_COLOR,
          "circle-opacity": ["*", 0.35, FIRE_EVENT_ZOOM_OPACITY],
        },
      });
      map.addLayer({
        id: "fire-events-circles",
        type: "circle",
        source: "fire-events",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["get", "pointCount"], 3, 6, 30, 18],
          "circle-color": FIRE_EVENT_COLOR,
          "circle-opacity": FIRE_EVENT_ZOOM_OPACITY,
          "circle-stroke-width": 2,
          "circle-stroke-color": "#ffffff",
          "circle-stroke-opacity": FIRE_EVENT_ZOOM_OPACITY,
        },
      });

      // Popup reutilizable — se abre en mouseenter (escritorio) y en click
      // (táctil/teclado) para que sea accesible en todos los dispositivos.
      const popup = new Popup({ closeButton: true, offset: 12, className: "fire-popup" });

      function showPopup(feature: MapGeoJSONFeature, lngLat: [number, number]) {
        const props = feature.properties as {
          name?: string;
          desc?: string;
          municipality?: string;
          province?: string;
        };
        const searchQuery = `112 incendio ${[props.municipality, props.province].filter(Boolean).join(" ")}`.trim();
        const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`;
        popup
          .setLngLat(lngLat)
          .setHTML(
            `<strong>${escapeHtml(props.name ?? "Incendio sin nombre")}</strong><br/>${escapeHtml(props.desc ?? "")}<br/><em>Detección automática, no sustituye al 112</em><br/><a href="${searchUrl}" target="_blank" rel="noopener noreferrer">Buscar información oficial ↗</a>`,
          )
          .addTo(map);
      }

      map.on("mouseenter", "fire-events-circles", (e) => {
        map.getCanvas().style.cursor = "pointer";
        const feature = e.features?.[0];
        if (!feature) return;
        showPopup(feature, (feature.geometry as GeoJSON.Point).coordinates as [number, number]);
      });
      map.on("mouseleave", "fire-events-circles", () => {
        map.getCanvas().style.cursor = "";
        popup.remove();
      });
      map.on("click", "fire-events-circles", (e) => {
        const feature = e.features?.[0];
        if (!feature) return;
        // En táctil/teclado el mouseenter no se dispara — mostrar popup en click
        if (!popup.isOpen()) {
          showPopup(feature, (feature.geometry as GeoJSON.Point).coordinates as [number, number]);
        }
        const id = feature.properties?.id as string | undefined;
        if (id) onSelectRef.current(id);
      });
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const source = map.getSource("fire-events") as GeoJSONSource | undefined;
    source?.setData(fires as unknown as GeoJSON.FeatureCollection);
  }, [fires]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedId) return;
    const feature = fires.features.find((f) => f.properties.id === selectedId);
    if (!feature) return;
    map.flyTo({ center: feature.geometry.coordinates, zoom: 10 });

    let cancelled = false;
    fetch(`/api/fires/${selectedId}/points`)
      .then((res) => (res.ok ? (res.json() as Promise<HotspotPointCollection>) : null))
      .then((data) => {
        if (cancelled || !data) return;
        hotspotPointsRef.current = data;
        const source = map.getSource("hotspot-points") as GeoJSONSource | undefined;
        source?.setData(data as unknown as GeoJSON.FeatureCollection);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedId, fires]);

  return (
    <div ref={containerRef} className="h-full w-full" role="application" aria-label="Mapa de incendios forestales en España" />
  );
}
