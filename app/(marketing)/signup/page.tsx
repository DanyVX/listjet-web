import type { Metadata } from "next";
import { Suspense } from "react";
import AuthForm from "@/components/AuthForm";

export const metadata: Metadata = {
  title: "Create your account — ListJet",
  description: "Sign up for ListJet and generate your first bulk eBay listing CSV in minutes.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/signup" },
  openGraph: {
    title: "Create your account — ListJet",
    description: "Sign up for ListJet and generate your first bulk eBay listing CSV in minutes.",
    url: "/signup",
    type: "website",
    siteName: "ListJet",
  },
  twitter: {
    card: "summary",
    title: "Create your account — ListJet",
    description: "Sign up for ListJet and generate your first bulk eBay listing CSV in minutes.",
  },
};

export default function SignupPage() {
  // AuthForm reads ?next= via useSearchParams to resume the page the
  // middleware bounced the user off. In the App Router that opts the
  // subtree into client-side rendering and MUST sit under a Suspense
  // boundary — without one, `next build` fails the whole route.
  return (
    <Suspense>
      <AuthForm mode="signup" />
    </Suspense>
  );
}
