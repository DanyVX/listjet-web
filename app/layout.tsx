import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import ScrollProgress from "@/components/ScrollProgress";

const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ListJet — Bulk eBay listings at any scale",
  description:
    "Point ListJet at any supplier, price every item automatically, and export upload-ready eBay CSVs in minutes.",
  openGraph: {
    title: "ListJet — Bulk eBay listings at any scale",
    description:
      "Search any supplier, auto-price, export eBay-ready CSVs in minutes.",
    type: "website",
  },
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

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body>
        <ScrollProgress />
        {children}
      </body>
    </html>
  );
}
