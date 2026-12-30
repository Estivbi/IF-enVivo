import { cookies, headers } from "next/headers";
import { Dashboard } from "@/components/dashboard";
import { countryBounds } from "@/lib/countries";
import { requestLocale } from "@/lib/request-locale";

export default async function Home({ searchParams }: { searchParams: Promise<{ tour?: string | string[] }> }) {
  // Vercel deduce el país de la conexión; aquí no se guarda.
  const code = (await headers()).get("x-vercel-ip-country");
  const bounds = code ? countryBounds(code) : null;
  return (
    <Dashboard
      locale={await requestLocale()}
      country={bounds ? code : null}
      bounds={bounds}
      tourSeen={(await cookies()).has("focos-tour") && (await searchParams).tour !== "1"}
    />
  );
}
