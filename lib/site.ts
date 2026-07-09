import type { Metadata } from "next";

// Canonical origin for absolute URLs (sitemap, robots, structured data, og:url).
// Set NEXT_PUBLIC_SITE_URL once the custom domain is attached; the Vercel
// subdomain stays as the fallback so nothing breaks before then.
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://listjet-web.vercel.app";

const OG_IMAGE = {
  url: "/og.png",
  width: 1200,
  height: 630,
  alt: "ListJet — bulk eBay listing generation",
};

export function pageMetadata({
  title,
  description,
  path,
  noindex = false,
}: {
  title: string;
  description: string;
  path: string;
  noindex?: boolean;
}): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title,
      description,
      url: path,
      type: "website",
      siteName: "ListJet",
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      site: "@listjet",
      title,
      description,
      images: ["/og.png"],
    },
  };
}
