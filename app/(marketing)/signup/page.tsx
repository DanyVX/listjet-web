import type { Metadata } from "next";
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
  return <AuthForm mode="signup" />;
}
