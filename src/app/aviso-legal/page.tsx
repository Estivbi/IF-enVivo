import type { Metadata } from "next";
import { ContentPage } from "@/components/content-page";
import { LEGAL } from "@/lib/pages";
import { requestLocale } from "@/lib/request-locale";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = LEGAL[await requestLocale()];
  return { title: title.includes("FOCOS") ? title : `${title} | FOCOS`, description };
}

export default async function AvisoLegalPage() {
  const locale = await requestLocale();
  return <ContentPage locale={locale} path="/aviso-legal" content={LEGAL[locale]} />;
}
