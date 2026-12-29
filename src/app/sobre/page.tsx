import type { Metadata } from "next";
import { ContentPage } from "@/components/content-page";
import { ABOUT } from "@/lib/pages";
import { requestLocale } from "@/lib/request-locale";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = ABOUT[await requestLocale()];
  return { title: title.includes("FOCOS") ? title : `${title} | FOCOS`, description };
}

export default async function SobrePage() {
  const locale = await requestLocale();
  return <ContentPage locale={locale} path="/sobre" content={ABOUT[locale]} />;
}
