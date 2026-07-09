import type { Metadata } from "next";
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
  return <AuthForm mode="login" />;
}
