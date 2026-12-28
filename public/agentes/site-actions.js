import { App } from "./script.js";
import { CAPITALES } from "./capitales.js";

export function registerActions(actions) {
  actions.register({
    name: "check_fires",
    description:
      "Nearest wildfires to a place in Spain from satellite data, with distance in km and data age. Call it for every question about fires near a place, only with a place the visitor asked about. Distances from mi-ubicacion are approximate. It never returns coordinates.",
    effect: "read",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["place"],
      properties: {
        place: {
          type: "string",
          enum: ["mi-ubicacion", ...CAPITALES.map((c) => c.id)],
          description: "Province capital id, or mi-ubicacion for the location the visitor shared on the page.",
        },
        includePast: { type: "boolean", description: "true only if the visitor asks about past fires." },
      },
    },
    execute: (args) => App.page.query({ ...args, coarse: true }),
  });
}
