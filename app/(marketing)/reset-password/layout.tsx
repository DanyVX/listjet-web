import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Set a new password — ListJet",
  description: "Choose a new password for your ListJet account.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/reset-password" },
};

export default function ResetPasswordLayout({ children }: { children: React.ReactNode }) {
  return children;
}
