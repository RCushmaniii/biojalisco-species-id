import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { LanguageProvider } from "@/contexts/language-context";
import { ThemeProvider } from "@/contexts/theme-context";
import { headers } from "next/headers";
import { hasClerkKey } from "@/lib/clerk-config";
import { NONCE_HEADER } from "@/lib/csp";
import { PWARegister } from "@/components/pwa-register";
import { PWAInstallPrompt } from "@/components/pwa-install-prompt";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0E0C08" },
    { media: "(prefers-color-scheme: light)", color: "#FAF6EE" },
  ],
};

export const metadata: Metadata = {
  title: {
    default: "BioJalisco Species Identifier",
    template: "%s — BioJalisco",
  },
  description:
    "AI-powered species identification for Jalisco biodiversity research. Verified against GBIF, iNaturalist, and CONABIO databases.",
  metadataBase: new URL("https://biojalisco.cushlabs.ai"),
  alternates: {
    canonical: "/",
    languages: {
      en: "/",
      es: "/",
      "x-default": "/",
    },
  },
  openGraph: {
    title: "BioJalisco Species Identifier",
    description:
      "AI-powered species identification verified against GBIF, iNaturalist, and CONABIO. Built for conservation biologists in Jalisco, Mexico.",
    siteName: "BioJalisco",
    locale: "en_US",
    alternateLocale: "es_MX",
    type: "website",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "BioJalisco Species Identifier",
    description:
      "AI-powered species identification verified against GBIF, iNaturalist, and CONABIO.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  icons: {
    icon: [
      { url: "/images/icon-96x96.png", sizes: "96x96", type: "image/png" },
      { url: "/images/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/images/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/images/apple-touch-icon.png",
  },
  other: {
    "apple-mobile-web-app-capable": "yes",
    "apple-mobile-web-app-status-bar-style": "black-translucent",
    "apple-mobile-web-app-title": "BioJalisco",
    "mobile-web-app-capable": "yes",
  },
  manifest: "/site.webmanifest",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The per-request nonce from middleware.ts. Reading a request header here is
  // also what makes every page render on demand, which a nonce requires: a
  // prerendered page would carry no nonce and could never hydrate.
  // See lib/csp.ts.
  const nonce = (await headers()).get(NONCE_HEADER) ?? undefined;

  const app = (
    <ThemeProvider>
      <LanguageProvider>
        <PWARegister />
        <PWAInstallPrompt />
        {children}
      </LanguageProvider>
    </ThemeProvider>
  );

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Set the theme before first paint to avoid a flash of the wrong
            theme on refresh. Mirrors the logic in ThemeProvider. */}
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('biojalisco-theme');if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';}document.documentElement.setAttribute('data-theme',t);}catch(e){}})();`,
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
      </head>
      {/* Clerk 7 (Core 3) requires ClerkProvider inside <body>, not wrapping <html>. */}
      <body>
        {hasClerkKey ? <ClerkProvider nonce={nonce}>{app}</ClerkProvider> : app}
      </body>
    </html>
  );
}
