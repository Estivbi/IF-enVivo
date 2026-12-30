import type { Metadata } from "next";
import Image from "next/image";
import Script from "next/script";
import "./agentes.css";

export const metadata: Metadata = {
  title: "FOCOS · ¿Hay fuego cerca?",
  description: "Pregunta por incendios cerca de cualquier lugar del mundo, con datos de satélite.",
  alternates: { canonical: "/agentes" },
};

const control =
  "min-h-11 rounded border border-gray-700 bg-gray-800 px-3 text-sm text-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400";

// El contenido lo rellenan los scripts de /agentes/ (ver public/agentes/).
export default function AgentesPage() {
  return (
    <div className="agentes min-h-screen bg-gray-950 text-gray-100">
      <header className="border-b border-gray-800 bg-gray-900">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4">
          {/* Enlaces normales: al volver aquí los scripts deben cargarse de nuevo. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className="flex min-h-14 items-center gap-2 transition hover:opacity-80">
            <Image src="/focosif-svg.svg" alt="" width={32} height={32} aria-hidden />
            <span className="text-lg font-semibold text-white">FOCOS</span>
          </a>
          <nav className="flex gap-4 text-sm text-gray-400">
            <a href="/sobre" className="flex min-h-11 items-center hover:text-gray-200">Sobre</a>
            <a href="/aviso-legal" className="flex min-h-11 items-center hover:text-gray-200">Aviso legal</a>
          </nav>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-3xl space-y-8 px-4 py-8">
        <div>
          <h1 className="text-3xl font-bold text-white" data-text="title">¿Hay fuego cerca?</h1>
          <p className="mt-2 text-gray-300" data-text="intro">
            Incendios de todo el mundo detectados por satélite. No es un aviso oficial: en una emergencia, llama al 112 en la UE o a tu número de emergencias local.
          </p>
        </div>

        <section className="rounded-lg border border-gray-700 bg-gray-900 p-4">
          <form id="query" className="flex flex-wrap items-center gap-2">
            <label htmlFor="place" className="text-sm text-gray-300" data-text="place">Lugar</label>
            <input id="place" type="text" autoComplete="off" maxLength={80} className={`${control} min-w-0 flex-1`} />
            <button type="button" id="share" className={control} data-text="share">Usar mi ubicación</button>
            <label className="flex min-h-11 w-full items-center gap-2 text-sm text-gray-300">
              <input type="checkbox" id="past" className="size-4 accent-orange-500" />
              <span data-text="past">Incluir incendios ya apagados</span>
            </label>
            <button
              type="submit"
              className="min-h-11 rounded bg-orange-700 px-5 text-sm font-medium text-white transition hover:bg-orange-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
              data-text="check"
            >
              Consultar
            </button>
          </form>
          <div id="result" aria-live="polite" />
        </section>

        <section aria-labelledby="assistant-heading">
          <h2 id="assistant-heading" className="text-xl font-semibold text-white" data-text="ask">Preguntar al asistente</h2>
          <p className="mt-2 text-xs text-gray-400" data-text="note" />
          <p id="assistant-status" role="status" className="my-3 text-sm text-orange-300">…</p>
          <div id="agent-app">
            <div data-ns-slot="header" />
            <div data-ns-slot="chat" />
            <div data-ns-slot="agents" />
            <div data-ns-slot="settings" />
          </div>
        </section>
      </main>

      <Script type="module" src="/agentes/script.js" strategy="afterInteractive" />
      <Script type="module" src="/agentes/site.js" strategy="afterInteractive" />
    </div>
  );
}
