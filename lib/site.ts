import type { Metadata } from "next";

// Canonical origin for absolute URLs (sitemap, robots, structured data, og:url).
// Set NEXT_PUBLIC_SITE_URL once the custom domain is attached; the Vercel
// subdomain stays as the fallback so nothing breaks before then. `||` (not
// `??`) on purpose: .env.local.example ships the key blank, so a fresh
// checkout has "" here, not undefined — `??` would let that empty string
// through and `new URL("")` throws, 500ing every page.
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://listjet-web.vercel.app";

/**
 * Support inbox. One constant so changing it is one edit, not a grep
 * across seven pages — legal pages, the footer, and the Enterprise
 * contact link all referenced the literal address independently, which
 * is exactly how a stale address survives a migration.
 *
 * Still a Gmail address by choice. A support@ on the custom domain is
 * strictly better for trust, but a deliverable inbox someone actually
 * reads beats a professional-looking one that bounces.
 */
export const SUPPORT_EMAIL = "danyworks948@gmail.com";

/** mailto: link for support, with an optional prefilled subject. */
export function supportMailto(subject?: string): string {
  return subject
    ? `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}`
    : `mailto:${SUPPORT_EMAIL}`;
}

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
