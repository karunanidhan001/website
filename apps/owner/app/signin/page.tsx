import { Suspense } from "react";
import { PasswordSignIn } from "@/components/password-auth";

export const metadata = { title: "Sign in with email | WarAunty" };

export default function SignInPage() {
  // Reads ?next= and ?email=; Suspense keeps the route static.
  return (
    <Suspense>
      <PasswordSignIn />
    </Suspense>
  );
}
