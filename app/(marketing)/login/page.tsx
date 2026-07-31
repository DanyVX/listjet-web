import type { Metadata } from "next";
import { Suspense } from "react";
import AuthForm from "@/components/AuthForm";

export const metadata: Metadata = {
  title: "Log in — ListJet",
  description: "Log in to your ListJet account.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/login" },
  openGraph: {
    title: "Log in — ListJet",
    description: "Log in to your ListJet account.",
    url: "/login",
    type: "website",
    siteName: "ListJet",
  },
  twitter: {
    card: "summary",
    title: "Log in — ListJet",
    description: "Log in to your ListJet account.",
  },
};

export default function LoginPage() {
  // AuthForm reads ?next= via useSearchParams to resume the page the
  // middleware bounced the user off. In the App Router that opts the
  // subtree into client-side rendering and MUST sit under a Suspense
  // boundary — without one, `next build` fails the whole route.
  return (
    <Suspense>
      <AuthForm mode="login" />
    </Suspense>
  );
}
