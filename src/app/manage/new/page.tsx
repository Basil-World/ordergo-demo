import { redirect } from "next/navigation";

// Onboarding lives on one page: /get-started (a super admin signed in there
// creates the cafe directly).
export default function NewCafeRedirect() {
  redirect("/get-started");
}
