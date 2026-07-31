import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import ScrollProgress from "@/components/ScrollProgress";
import { SITE_URL } from "@/lib/site";
import { StoreProvider } from "@/lib/StoreContext";
import SupportChat from "@/components/SupportChat";

const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "ListJet — Bulk eBay listings at any scale",
  description:
    "Point ListJet at any eBay seller, price every item automatically, and export upload-ready eBay CSVs in minutes.",
  icons: { icon: "/icon.png", shortcut: "/icon.png", apple: "/icon.png" },
  alternates: { canonical: "/" },
  openGraph: {
    title: "ListJet — Bulk eBay listings at any scale",
    description:
      "Search any eBay seller, auto-price, export eBay-ready CSVs in minutes.",
    type: "website",
    siteName: "ListJet",
    url: "/",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "ListJet — bulk eBay listing generation" }],
  },
  twitter: {
    card: "summary_large_image",
    site: "@listjet",
    title: "ListJet — Bulk eBay listings at any scale",
    description: "Search any eBay seller, auto-price, export eBay-ready CSVs in minutes.",
    images: ["/og.png"],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FCFCFD" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0B0D" },
  ],
};

const themeInit = `
(function(){
  try {
    var t = localStorage.getItem('theme') ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', t);
  } catch(e){}
})();
`;

const plausibleDomain = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
        {/*
          Plausible: cookieless, no consent banner needed, and only mounted
          when NEXT_PUBLIC_PLAUSIBLE_DOMAIN is set so local dev and preview
          deploys never count toward production numbers. The `.manual`
          variant would need explicit pageview calls; we use the default
          script and add custom events on top via lib/analytics.ts.
        */}
        {plausibleDomain && (
          <>
            <script
              defer
              data-domain={plausibleDomain}
              src="https://plausible.io/js/script.tagged-events.js"
            />
            {/* The stub queues custom events fired before the script lands. */}
            <script
              dangerouslySetInnerHTML={{
                __html:
                  "window.plausible=window.plausible||function(){(window.plausible.q=window.plausible.q||[]).push(arguments)}",
              }}
            />
          </>
        )}
      </head>
      <body>
        <a href="#main" className="skip-link">Skip to content</a>
        <ScrollProgress />
        <StoreProvider>
          <div id="main">{children}</div>
        </StoreProvider>
        <SupportChat />
      </body>
    </html>
  );
}
