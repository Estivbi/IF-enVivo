import { state } from "./estado.js";
import { checkFires } from "./incendios.js";

export function registerActions(actions) {
  actions.register({
    name: "check_fires",
    description:
      "Nearest wildfires to any place in the world from satellite data, with distance in km and data age. Call it for every question about fires near a place, only with a place the visitor asked about. If several places share the name it returns code ambiguous with candidates and no fires. Distances from mi-ubicacion are approximate. It never returns coordinates.",
    effect: "read",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["place"],
      properties: {
        place: {
          type: "string",
          minLength: 2,
          maxLength: 80,
          description:
            "Town or city, never a whole country or region, with its country if the visitor gave it, as in 'Valencia, Venezuela'. Also a candidate id, or mi-ubicacion for the location the visitor shared on the page.",
        },
        includePast: { type: "boolean", description: "true only if the visitor asks about past fires." },
      },
    },
    execute: async (args) => {
      let show;
      // Un fallo al pintar no deja al asistente sin respuesta.
      const paint = (step) => {
        try {
          step();
        } catch (error) {
          console.error("No se ha podido pintar la consulta", error);
        }
      };
      paint(() => (show = state.onQuery?.()));
      const result = await checkFires({ ...args, location: state.location, coarse: true });
      paint(() => show?.(result));
      return result;
    },
  });
}
