import type { Metadata } from "next";

// The auth page itself is a client component, so its metadata lives here.
export const metadata: Metadata = {
  title: "Log in — ListJet",
  description: "Log in to ListJet or create your account.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/auth" },
  // Replaces the inherited homepage Open Graph block so an accidentally
  // shared login URL doesn't render the marketing hero card.
  openGraph: {
    title: "Log in — ListJet",
    description: "Log in to ListJet or create your account.",
    url: "/auth",
    type: "website",
    siteName: "ListJet",
  },
  twitter: {
    card: "summary",
    title: "Log in — ListJet",
    description: "Log in to ListJet or create your account.",
  },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return children;
}
