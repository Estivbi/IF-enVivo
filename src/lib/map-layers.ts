import type { StyleSpecification } from "maplibre-gl";
import type { DataDrivenPropertyValueSpecification } from "@maplibre/maplibre-gl-style-spec";

export const STREETS_STYLE = "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";

const esri = (service: string) => `https://server.arcgisonline.com/ArcGIS/rest/services/${service}/MapServer/tile/{z}/{y}/{x}`;

// Esri World Imagery no lleva nombres: los pone su capa de fronteras y lugares.
export const SATELLITE_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    satellite: {
      type: "raster",
      tiles: [esri("World_Imagery")],
      tileSize: 256,
      attribution: "Esri, Maxar, Earthstar Geographics",
    },
    "satellite-labels": { type: "raster", tiles: [esri("Reference/World_Boundaries_and_Places")], tileSize: 256 },
  },
  layers: [
    { id: "satellite", type: "raster", source: "satellite" },
    { id: "satellite-labels", type: "raster", source: "satellite-labels" },
  ],
};

function nasaTrueColor(): string {
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_SNPP_CorrectedReflectance_TrueColor/default/${yesterday}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`;
}

// Sin TIME, el servidor da su última pasada disponible.
const eumetsat = (layer: string) =>
  `https://view.eumetsat.int/geoserver/ows?service=WMS&version=1.3.0&request=GetMap&layers=${layer}&bbox={bbox-epsg-3857}&width=256&height=256&crs=EPSG:3857&format=image/png&transparent=true`;

export type OverlayId = "nasa" | "msg" | "mtg";
export const OVERLAYS: { id: OverlayId; tiles: () => string; attribution: string; maxzoom?: number }[] = [
  { id: "nasa", tiles: nasaTrueColor, attribution: "NASA GIBS / VIIRS", maxzoom: 9 },
  { id: "msg", tiles: () => eumetsat("msg_fes:fire"), attribution: "EUMETSAT" },
  { id: "mtg", tiles: () => eumetsat("mtg_fd:rgb_firetemperature"), attribution: "EUMETSAT" },
];

// Como el mapa oficial de FIRMS: de amarillo a rojo según la potencia (MW).
export const FRP_COLOR: DataDrivenPropertyValueSpecification<string> = [
  "interpolate",
  ["linear"],
  ["coalesce", ["get", "frp"], 5],
  0, "#fde047",
  15, "#f97316",
  60, "#dc2626",
];
