import Image from "next/image";
import Link from "next/link";
import { MESSAGES, type Locale } from "@/lib/i18n";
import type { PageContent } from "@/lib/pages";

function Text({ children }: { children: string }) {
  return children.split(/(\[[^\]]+\]\([^)]+\))/).map((part, i) => {
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    return link ? (
      <a key={i} href={link[2]} target="_blank" rel="noopener noreferrer" className="link">
        {link[1]}
      </a>
    ) : (
      part
    );
  });
}

export function ContentPage({ locale, path, content }: { locale: Locale; path: "/sobre" | "/aviso-legal"; content: PageContent }) {
  const t = MESSAGES[locale];
  const other = locale === "es" ? "en" : "es";
  return (
    <div className="min-h-screen bg-white text-ink">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-x-5 px-4 py-2 text-sm">
          <Link href="/" className="flex min-h-11 items-center gap-2 text-lg font-semibold">
            <Image src="/focosif-svg.svg" alt="" width={30} height={30} />
            FOCOS
          </Link>
          <nav className="flex gap-5">
            <Link href="/" className="link inline-flex min-h-11 items-center">{t.nav.back}</Link>
            {path === "/sobre" ? (
              <Link href="/aviso-legal" className="link inline-flex min-h-11 items-center">{t.nav.legal}</Link>
            ) : (
              <Link href="/sobre" className="link inline-flex min-h-11 items-center">{t.nav.about}</Link>
            )}
            <a href={`${path}?lang=${other}`} lang={other} aria-label={other === "es" ? "Español" : "English"} className="link inline-flex min-h-11 items-center">
              {other.toUpperCase()}
            </a>
          </nav>
        </div>
      </header>
      <main id="main-content" className="mx-auto max-w-2xl px-4 py-12">
        <h1 className="text-4xl font-semibold tracking-tight">{content.title}</h1>
        <p className="mt-3 text-lg text-ink-mid">{content.intro}</p>
        {content.sections.map(({ title, body }) => (
          <section key={title} className="mt-10 space-y-3 text-base/7 text-ink-mid">
            <h2 className="text-xl font-semibold text-ink">{title}</h2>
            {body.map((block, i) =>
              typeof block === "string" ? (
                <p key={i}><Text>{block}</Text></p>
              ) : (
                <ul key={i} className="list-disc space-y-2 pl-5 marker:text-ink-soft">
                  {block.map((item) => <li key={item}><Text>{item}</Text></li>)}
                </ul>
              ),
            )}
          </section>
        ))}
      </main>
    </div>
  );
}
