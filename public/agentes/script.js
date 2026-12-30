import { state } from "./estado.js";
import { checkFires } from "./incendios.js";

const TEXT = {
  es: {
    title: "¿Hay fuego cerca?",
    hint: "Ciudad o pueblo",
    ready: "Asistente listo.",
    greeting: "Pregúntame si hay fuego cerca de cualquier lugar del mundo o de tu ubicación.",
    needsKey: "Añade la clave de tu proveedor en los ajustes del modelo, más abajo.",
    broken: "El asistente no ha cargado. Puedes usar la página igualmente.",
    errors: {
      place: "No encuentro ese lugar. Escribe una ciudad y su país, o comparte tu ubicación.",
      data: "Los datos no están disponibles ahora mismo.",
      ambiguous: "Hay varios lugares con ese nombre. ¿Cuál buscas?",
    },
    intro: "Incendios de todo el mundo detectados por satélite. No es un aviso oficial: en una emergencia, llama al 112 en la UE o a tu número de emergencias local.",
    place: "Lugar",
    mine: "Mi ubicación",
    share: "Usar mi ubicación",
    past: "Incluir incendios ya apagados",
    check: "Consultar",
    none: "No hay incendios activos detectados.",
    age: (h) => `Última detección guardada hace ${h} h.`,
    noAge: "No hay detecciones guardadas.",
    unnamed: "Lugar sin nombre",
    active: "activo",
    inactive: "pasado",
    km: (f) => `a ${f.distanceKm} km`,
    denied: "No se ha podido obtener tu ubicación. Escribe un lugar.",
    ask: "Preguntar al asistente",
    note: "Tus mensajes y el resultado de la consulta van al proveedor del modelo (por defecto, a través de Vercel AI Gateway). Tu ubicación se redondea a unos 10 km antes de calcular lo que ve el asistente. No necesitas clave.",
    loading: "Consultando…",
  },
  en: {
    title: "Is there a fire nearby?",
    hint: "City or town",
    ready: "Assistant ready.",
    greeting: "Ask me if there is a fire near any place in the world or your location.",
    needsKey: "Add your AI provider key in the model settings below.",
    broken: "The assistant could not load. You can still use the page.",
    errors: {
      place: "I cannot find that place. Type a city and its country, or share your location.",
      data: "The data is not available right now.",
      ambiguous: "Several places share that name. Which one?",
    },
    intro: "Satellite-detected wildfires around the world. Not an official alert: in an emergency, call 112 in the EU or your local emergency number.",
    place: "Place",
    mine: "My location",
    share: "Use my location",
    past: "Include fires already out",
    check: "Check",
    none: "No active fires detected.",
    age: (h) => `Latest stored detection ${h} h ago.`,
    noAge: "No stored detections.",
    unnamed: "Unnamed place",
    active: "active",
    inactive: "past",
    km: (f) => `${f.distanceKm} km away`,
    denied: "Your location is not available. Type a place.",
    ask: "Ask the assistant",
    note: "Your messages and the query result go to the model provider (through Vercel AI Gateway by default). Your location is rounded to about 10 km before computing what the assistant sees. No key needed.",
    loading: "Checking…",
  },
};

class Page {
  /** Lugar elegido que no es el texto del campo: mi-ubicacion o el id de un candidato. */
  choice = null;
  turn = 0;

  constructor() {
    this.lang = navigator.language?.startsWith("es") ? "es" : "en";
    this.text = TEXT[this.lang];
    this.countries = new Intl.DisplayNames([this.lang], { type: "region" });
    document.documentElement.lang = this.lang;
    document.title = `FOCOS · ${this.text.title}`;
    for (const node of document.querySelectorAll("[data-text]")) {
      node.textContent = this.text[node.dataset.text];
    }
    this.input = document.querySelector("#place");
    this.input.placeholder = this.text.hint;
    this.input.addEventListener("input", () => (this.choice = null));
    document.querySelector("#share").addEventListener("click", () => this.share());
    document.querySelector("#query").addEventListener("submit", (event) => {
      event.preventDefault();
      this.query();
    });
    state.onResult = (result) => {
      this.turn += 1;
      this.render(result);
    };
  }

  share() {
    const denied = () => this.show(this.text.denied);
    if (!navigator.geolocation) return denied();
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      state.location = [coords.longitude, coords.latitude];
      this.choose("mi-ubicacion", this.text.mine);
    }, denied);
  }

  choose(place, label) {
    this.choice = place;
    this.input.value = label;
  }

  async query() {
    this.turn += 1;
    const { turn } = this;
    this.show(this.text.loading);
    const result = await checkFires({
      place: this.choice ?? this.input.value,
      location: state.location,
      includePast: document.querySelector("#past").checked,
    });
    // Una respuesta que llega tarde no tapa la última.
    if (turn === this.turn) this.render(result);
  }

  show(message) {
    document.querySelector("#result").replaceChildren(this.element("p", message));
  }

  element(tag, content) {
    const node = document.createElement(tag);
    node.textContent = content;
    return node;
  }

  where(...parts) {
    return [...new Set(parts.filter(Boolean))].join(", ");
  }

  country(code) {
    return code ? this.countries.of(code) : null;
  }

  candidate({ id, name, region, countryCode }) {
    const label = this.where(name, region, this.country(countryCode));
    const button = this.element("button", label);
    button.type = "button";
    button.className = "candidate";
    button.addEventListener("click", () => {
      this.choose(id, label);
      this.input.focus();
      this.query();
    });
    const item = document.createElement("li");
    item.append(button);
    return item;
  }

  render(result) {
    if (!result.ok) {
      this.show(this.text.errors[result.code] ?? this.text.errors.data);
      if (result.code !== "ambiguous") return;
      const list = document.createElement("ul");
      list.append(...result.candidates.map((candidate) => this.candidate(candidate)));
      document.querySelector("#result").append(list);
      return;
    }
    const list = document.createElement("ul");
    for (const fire of result.fires) {
      const where = this.where(fire.municipality ?? this.text.unnamed, fire.province, this.country(fire.countryCode));
      list.append(this.element("li", `${where} · ${this.text.km(fire)} · ${this.text[fire.status] ?? fire.status}`));
    }
    const { name, region, countryCode } = result.resolvedPlace;
    const place = name === "mi-ubicacion" ? this.text.mine : this.where(name, region, this.country(countryCode));
    const age = result.dataAgeHours === null ? this.text.noAge : this.text.age(result.dataAgeHours);
    document
      .querySelector("#result")
      .replaceChildren(
        this.element("p", `${this.text.place}: ${place}`),
        result.fires.length ? list : this.element("p", this.text.none),
        this.element("p", age),
      );
  }
}

export class App {
  static page = new Page();
}
