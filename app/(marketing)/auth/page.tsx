import { redirect } from "next/navigation";

// The combined login/signup page moved to dedicated /login and /signup routes;
// this stub keeps every old /auth link and bookmark working.
export default function AuthPage() {
  redirect("/login");
}
