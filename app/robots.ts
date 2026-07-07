import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/dashboard",
          "/tool",
          "/billing",
          "/settings",
          "/listings",
          "/exports",
          "/feedback",
          "/roadmap",
          "/api/",
        ],
      },
    ],
    sitemap: "https://listjet-web.vercel.app/sitemap.xml",
  };
}
