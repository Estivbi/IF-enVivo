import { CAPITALES } from "./capitales.js";
import { approximate, checkFires } from "./incendios.js";

const TEXT = {
  es: {
    title: "¿Hay fuego cerca?",
    choose: "Elige un lugar",
    ready: "Asistente listo.",
    greeting: "Pregúntame si hay fuego cerca de una capital de provincia o de tu ubicación.",
    needsKey: "Añade la clave de tu proveedor en los ajustes del modelo, más abajo.",
    broken: "El asistente no ha cargado. Puedes usar la página igualmente.",
    intro: "Incendios detectados por satélite en España. No es un aviso oficial: en una emergencia, llama al 112.",
    place: "Lugar",
    mine: "Mi ubicación",
    share: "Usar mi ubicación",
    past: "Incluir incendios ya apagados",
    check: "Consultar",
    none: "No hay incendios activos detectados.",
    age: (h) => `Última detección guardada hace ${h} h.`,
    noAge: "No hay detecciones guardadas.",
    active: "activo",
    inactive: "pasado",
    km: (f) => `a ${f.distanceKm} km`,
    denied: "No se ha podido obtener tu ubicación. Elige una capital.",
    ask: "Preguntar al asistente",
    note: "Tus mensajes y el resultado de la consulta van al proveedor del modelo (por defecto, a través de Vercel AI Gateway). Tu ubicación se redondea a unos 10 km antes de calcular lo que ve el asistente. No necesitas clave.",
    loading: "Consultando…",
  },
  en: {
    title: "Is there a fire nearby?",
    choose: "Pick a place",
    ready: "Assistant ready.",
    greeting: "Ask me if there is a fire near a province capital or your location.",
    needsKey: "Add your AI provider key in the model settings below.",
    broken: "The assistant could not load. You can still use the page.",
    errors: {
      place: "Pick a place or share your location first.",
      data: "The fire data is not available right now.",
    },
    intro: "Satellite-detected wildfires in Spain. Not an official alert: in an emergency, call 112.",
    place: "Place",
    mine: "My location",
    share: "Use my location",
    past: "Include fires already out",
    check: "Check",
    none: "No active fires detected.",
    age: (h) => `Latest stored detection ${h} h ago.`,
    noAge: "No stored detections.",
    active: "active",
    inactive: "past",
    km: (f) => `${f.distanceKm} km away`,
    denied: "Your location is not available. Pick a capital.",
    ask: "Ask the assistant",
    note: "Your messages and the query result go to the model provider (through Vercel AI Gateway by default). Your location is rounded to about 10 km before computing what the assistant sees. No key needed.",
    loading: "Checking…",
  },
};

class Page {
  location = null;

  constructor() {
    this.lang = navigator.language?.startsWith("es") ? "es" : "en";
    this.text = TEXT[this.lang];
    document.documentElement.lang = this.lang;
    document.title = `FOCOS · ${this.text.title}`;
    for (const node of document.querySelectorAll("[data-text]")) {
      node.textContent = this.text[node.dataset.text];
    }
    this.select = document.querySelector("#place");
    for (const capital of CAPITALES) {
      this.select.add(new Option(capital.name, capital.id));
    }
    this.select.add(new Option(this.text.choose, ""), 0);
    this.select.value = "";
    document.querySelector("#share").addEventListener("click", () => this.share());
    document.querySelector("#query").addEventListener("submit", (event) => {
      event.preventDefault();
      const includePast = document.querySelector("#past").checked;
      this.query({ includePast });
    });
  }

  share() {
    const denied = () => this.show(this.text.denied);
    if (!navigator.geolocation) return denied();
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      this.location = [coords.longitude, coords.latitude];
      if (!this.select.querySelector('[value="mi-ubicacion"]')) {
        this.select.add(new Option(this.text.mine, "mi-ubicacion"), 0);
      }
      this.select.value = "mi-ubicacion";
    }, denied);
  }

  origin(place) {
    if (place === "mi-ubicacion") return this.location;
    return CAPITALES.find((c) => c.id === place)?.coords ?? null;
  }

  async query({ place = this.select.value, includePast = false, coarse = false } = {}) {
    this.show(this.text.loading);
    const exact = this.origin(place);
    const origin = coarse && place === "mi-ubicacion" ? approximate(exact) : exact;
    const result = await checkFires({ origin, includePast });
    this.render(result);
    return { ...result, place };
  }

  show(message) {
    document.querySelector("#result").replaceChildren(this.element("p", message));
  }

  element(tag, content) {
    const node = document.createElement(tag);
    node.textContent = content;
    return node;
  }

  render(result) {
    if (!result.ok) return this.show(this.text.errors?.[result.code] ?? result.reason);
    const list = document.createElement("ul");
    for (const fire of result.fires) {
      const where = [fire.municipality, fire.province].filter(Boolean).join(", ") || "España";
      list.append(this.element("li", `${where} · ${this.text.km(fire)} · ${this.text[fire.status] ?? fire.status}`));
    }
    const age = result.dataAgeHours === null ? this.text.noAge : this.text.age(result.dataAgeHours);
    document
      .querySelector("#result")
      .replaceChildren(result.fires.length ? list : this.element("p", this.text.none), this.element("p", age));
  }
}

export class App {
  static page = new Page();
}
