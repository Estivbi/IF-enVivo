import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { MESSAGES } from "@/lib/i18n";
import { requestLocale } from "@/lib/request-locale";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_URL = "https://if-en-vivo-lret.vercel.app";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await requestLocale();
  const { title, description } = MESSAGES[locale];
  return {
    metadataBase: new URL(SITE_URL),
    title,
    description,
    openGraph: {
      type: "website",
      siteName: "FOCOS",
      title,
      description,
      locale: locale === "es" ? "es_ES" : "en_US",
      images: [{ url: "/og-image.png", width: 1024, height: 1024, alt: "FOCOS" }],
    },
    twitter: { card: "summary_large_image", title, description, images: ["/og-image.png"] },
    robots: { index: true, follow: true },
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await requestLocale();
  return (
    <html lang={locale}>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-action focus:px-3 focus:py-2 focus:text-sm focus:text-white"
        >
          {MESSAGES[locale].skip}
        </a>
        {children}
      </body>
    </html>
  );
}
