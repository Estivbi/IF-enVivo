import { headers } from "next/headers";
import { isLocale, LOCALE_HEADER, type Locale } from "./i18n";

/** Idioma que ha decidido el middleware. */
export async function requestLocale(): Promise<Locale> {
  const locale = (await headers()).get(LOCALE_HEADER);
  return isLocale(locale) ? locale : "es";
}
